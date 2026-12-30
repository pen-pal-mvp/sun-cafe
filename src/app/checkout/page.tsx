'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { createClient } from '@/utils/supabase/client';

function CheckoutContent() {
  const [supabase] = useState(() => createClient());
  const router = useRouter();
  const searchParams = useSearchParams();

  const [session, setSession] = useState<any>(null);
  const [authStatus, setAuthStatus] = useState<'checking' | 'ready' | 'unauthenticated'>('checking');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [copied, setCopied] = useState(false);

  const isReturning = searchParams.get('returning') === 'true';
  const lang = searchParams.get('lang') || 'ko';
  const learn = searchParams.get('learn') || 'ja';

  useEffect(() => {
    let isMounted = true;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!isMounted) return;
      if (nextSession) {
        setSession(nextSession);
        setAuthStatus('ready');
        if (timeoutId) clearTimeout(timeoutId);
      }
    });

    const resolveSession = async () => {
      try {
        // PKCEフローの ?code=... が付いている場合は先にセッション交換を試みる
        const code = searchParams.get('code');
        if (code) {
          await supabase.auth.exchangeCodeForSession(code).catch(() => {});
        }

        const {
          data: { session: currentSession },
        } = await supabase.auth.getSession();

        if (!isMounted) return;

        if (currentSession) {
          setSession(currentSession);
          setAuthStatus('ready');
          return;
        }

        // ハッシュ処理等の遅延に備えて最大4秒待機してから未認証判定する
        timeoutId = setTimeout(async () => {
          const {
            data: { session: retrySession },
          } = await supabase.auth.getSession();
          if (!isMounted) return;
          if (retrySession) {
            setSession(retrySession);
            setAuthStatus('ready');
          } else {
            setAuthStatus('unauthenticated');
          }
        }, 4000);
      } catch (err) {
        console.error('セッション確認エラー:', err);
        if (isMounted) setAuthStatus('unauthenticated');
      }
    };

    resolveSession();

    return () => {
      isMounted = false;
      subscription.unsubscribe();
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [supabase, searchParams]);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText('NOELCAFE');
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      alert('쿠폰 코드 / クーポンコード: NOELCAFE');
    }
  };

  const handleProceedToStripe = async () => {
    if (!session || submitting) return;

    setSubmitting(true);
    setErrorMessage('');

    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: session.user.id,
          email: session.user.email,
          is_returning: isReturning,
          lang: lang,
          learn: learn,
        }),
      });

      const data = await res.json();
      if (res.ok && data.url) {
        window.location.href = data.url;
      } else {
        throw new Error(data.error || 'Checkout URL error');
      }
    } catch (error) {
      console.error(error);
      setErrorMessage(
        '결제 화면 준비 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.\n/ 決済画面の準備中にエラーが発生しました。少し待ってからもう一度お試しください。'
      );
      setSubmitting(false);
    }
  };

  if (authStatus === 'checking') {
    return (
      <div className="bg-white border border-[#e6dfd5] rounded-2xl p-8 shadow-sm max-w-md w-full text-center">
        <p className="text-lg sm:text-xl text-[#4a3b32] font-bold animate-pulse leading-relaxed">
          인증 정보를 확인하는 중입니다...
          <br />
          認証情報を確認しています...
        </p>
      </div>
    );
  }

  if (authStatus === 'unauthenticated') {
    return (
      <div className="bg-white border border-[#e6dfd5] rounded-2xl p-6 sm:p-8 shadow-sm max-w-md w-full text-center space-y-5">
        <h2 className="text-xl sm:text-2xl font-bold text-[#4a3b32]">
          링크가 만료되었어요 / リンクの有効期限が切れています
        </h2>
        <p className="text-sm sm:text-base text-[#5c4d44] leading-relaxed">
          認証リンクの期限が切れているか、すでに使用済みです。お手数ですが、もう一度メールアドレスを入力してリンクを受け取ってください。
          <span className="block mt-2 text-[#7a695f]">
            인증 링크가 만료되었거나 이미 사용되었습니다. 번거로우시겠지만 이메일을 다시 입력해 링크를 받아주세요.
          </span>
        </p>
        <div className="flex flex-col gap-3">
          <Button
            type="button"
            onClick={() => router.push('/terms')}
            className="w-full bg-[#879977] hover:bg-[#738563] text-white font-bold text-base py-4 h-auto rounded-xl"
          >
            利用規約・メール入力へ戻る / 약관·이메일 입력으로
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push('/')}
            className="w-full border-[#4a3b32] text-[#4a3b32] font-bold hover:bg-[#efebe3] text-base py-3.5 h-auto rounded-xl"
          >
            トップページへ戻る / 메인으로 돌아가기
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-[#e6dfd5] rounded-2xl p-6 sm:p-8 shadow-sm max-w-lg w-full space-y-6">
      {/* ステップ表示 */}
      <div className="text-center">
        <span className="inline-block px-3 py-1 rounded-full bg-[#879977] text-white text-xs sm:text-sm font-bold mb-3">
          STEP 2 / 3 · メール認証完了 / 이메일 인증 완료
        </span>
        <h2 className="text-xl sm:text-2xl font-bold text-[#4a3b32] leading-snug">
          決済画面へ進む前のご確認
          <span className="block text-base sm:text-lg font-bold text-[#6e584a] mt-1">
            결제 화면으로 이동하기 전 확인
          </span>
        </h2>
      </div>

      {/* 初回登録ユーザー向け：NOELCAFE 3ヶ月無料ガイド */}
      {!isReturning && (
        <div className="bg-[#f8f4ee] border-2 border-[#879977] rounded-xl p-4 sm:p-5 space-y-3 text-center">
          <p className="text-sm sm:text-base font-bold text-[#4a3b32]">
            🎁 先着50名様・3ヶ月無料クーポン / 선착순 50명 3개월 무료 쿠폰
          </p>

          <div className="flex items-center justify-center gap-3 bg-white border border-[#d9cbb8] rounded-lg py-2.5 px-4">
            <code className="text-lg sm:text-xl font-bold tracking-widest text-[#4a3b32]">
              NOELCAFE
            </code>
            <button
              type="button"
              onClick={handleCopyCode}
              className="px-3.5 py-1.5 rounded-md bg-[#4a3b32] hover:bg-[#382c25] text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap"
            >
              {copied ? '복사됨 ✓ / コピー済 ✓' : '복사 / コピー'}
            </button>
          </div>

          <p className="text-xs sm:text-sm text-[#5c4d44] leading-relaxed text-left">
            次のStripe画面で<strong>「プロモーションコードを追加」</strong>を押し、<strong>NOELCAFE</strong> を貼り付けると合計が <strong>0円</strong> になります。0円表示をご確認のうえ確定してください。
            <span className="block mt-1.5 text-[#6e584a]">
              다음 Stripe 화면에서 <strong>‘프로모션 코드 추가’</strong>를 눌러 <strong>NOELCAFE</strong>를 입력하면 결제 금액이 <strong>0원</strong>으로 변경됩니다. 0원을 확인한 뒤 진행해 주세요.
            </span>
          </p>
        </div>
      )}

      {/* エラー表示 */}
      {errorMessage && (
        <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl p-3.5 text-xs sm:text-sm whitespace-pre-wrap leading-relaxed text-center">
          {errorMessage}
        </div>
      )}

      {/* Stripe遷移ボタン */}
      <div className="space-y-3">
        <Button
          type="button"
          onClick={handleProceedToStripe}
          disabled={submitting}
          className="w-full bg-[#879977] hover:bg-[#738563] disabled:bg-[#cfc7be] text-white font-bold text-base sm:text-lg py-4 h-auto rounded-xl shadow-sm whitespace-normal text-center leading-snug"
        >
          {submitting
            ? 'Stripe画面へ移動中... / Stripe 화면으로 이동 중...'
            : isReturning
            ? 'Stripe決済画面へ進む / Stripe 결제 화면으로 이동'
            : 'Stripe画面へ進む（3ヶ月無料コード入力）\n/ Stripe 화면으로 이동 (3개월 무료 코드 입력)'}
        </Button>

        <p className="text-xs text-[#7a695f] text-center leading-relaxed">
          ※ 無料期間中に解約された場合、料金は一切かかりません。
          <br />※ 무료 기간 내 해지 시 요금이 부과되지 않습니다.
        </p>
      </div>
    </div>
  );
}

export default function CheckoutRedirect() {
  return (
    <main className="min-h-screen w-full overflow-x-hidden bg-[#fdfbf7] flex flex-col">
      <header className="flex justify-center sm:justify-start items-center px-4 py-4 sm:px-8 sm:py-5 bg-[#f4efe8] border-b border-[#e6dfd5]">
        <h1 className="text-xl sm:text-2xl font-bold text-[#4a3b32] whitespace-nowrap">
          순카페 (純喫茶)
        </h1>
      </header>

      <div className="flex-1 flex justify-center items-center px-4 py-8">
        <Suspense
          fallback={
            <p className="text-lg sm:text-xl text-[#4a3b32] font-bold text-center">
              로딩 중... / 読み込み中...
            </p>
          }
        >
          <CheckoutContent />
        </Suspense>
      </div>
    </main>
  );
}