'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { createClient } from '@/utils/supabase/client';

export default function Home() {
  const router = useRouter();
  const supabase = createClient();

  const [email, setEmail] = useState('');
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const fetchRecentUsers = async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        // 💡 トップページでも退会した人(is_deleted: true)は表示させない
        .neq('is_deleted', true)
        // 💡 1番優先：更新日が新しい順 (nullsFirst: false で更新歴のない人を下に下げる)
        .order('updated_at', { ascending: false, nullsFirst: false })
        // 💡 2番優先：アカウント作成日が新しい順
        .order('created_at', { ascending: false })
        .limit(4);

      if (error) {
        console.error('사용자 목록 가져오기 에러:', error);
      } else if (data) {
        setUsers(data);
      }
      setLoading(false);
    };

    fetchRecentUsers();
  }, [supabase]);

  // 💡 クーポンコードのワンタップコピー
  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText('NOELCAFE');
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      alert('쿠폰 코드 / クーポンコード: NOELCAFE');
    }
  };

  // 💡 【会員の動線】ログインボタン：マジックリンクを送信して /letters へ
  const handleLogin = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      alert('이메일을 입력해주세요. / メールアドレスを入力してください。');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      alert('올바른 이메일 형식이 아닙니다. / 正しいメールアドレスの形式で入力してください。');
      return;
    }

    setAuthLoading(true);

    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('is_deleted')
        .eq('email', trimmedEmail)
        .maybeSingle();

      if (profile && profile.is_deleted) {
        alert('등록되지 않은 이메일입니다. 신규가입을 진행해주세요.\n/ 登録されていないメールアドレスです。「新規登録」を行ってください。');
        setAuthLoading(false);
        return;
      }

      const { error } = await supabase.auth.signInWithOtp({
        email: trimmedEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/letters`,
          shouldCreateUser: false,
        },
      });

      if (error) {
        alert('등록되지 않은 이메일입니다. 신규가입을 진행해주세요.\n/ 登録されていないメールアドレスです。「新規登録」を行ってください。');
      } else {
        alert('✨ 메일함을 확인해주세요! 로그인 링크를 보냈습니다.\n/ メールをご確認ください！ログインリンクを送信しました。');
        setEmail('');
      }
    } catch (error: any) {
      console.error(error);
      alert(`오류 발생 / エラー: ${error.message}`);
    } finally {
      setAuthLoading(false);
    }
  };

  // 💡 【非会員の動線】新規登録ボタン：利用規約ページへ遷移
  const handleSignUp = () => {
    router.push('/terms');
  };

  return (
    <main className="min-h-screen w-full overflow-x-hidden bg-[#fdfbf7] text-[#4a3b32]">
      {/* ヘッダー */}
      <header className="flex flex-col md:flex-row justify-between items-center gap-4 md:gap-6 px-4 py-5 md:px-8 md:py-6 bg-[#f4efe8] border-b border-[#e6dfd5]">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#4a3b32] whitespace-nowrap">
          순카페 (純喫茶)
        </h1>

        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 items-center w-full md:w-auto">
          <input
            type="email"
            placeholder="이메일 / メールアドレス"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={254}
            className="px-4 py-2.5 sm:py-3 border border-[#d3c9c1] rounded-md text-base sm:text-lg text-[#4a3b32] focus:outline-none focus:ring-2 focus:ring-[#879977] w-full sm:w-64 bg-white placeholder-[#a39891]"
          />
          <div className="grid grid-cols-2 sm:flex gap-2.5 sm:gap-4 w-full sm:w-auto">
            <Button
              type="button"
              onClick={handleLogin}
              disabled={authLoading}
              variant="outline"
              className="w-full sm:w-auto border-[#4a3b32] text-[#4a3b32] font-bold hover:bg-[#efebe3] text-sm sm:text-lg px-2 sm:px-6 py-2.5 sm:py-3 h-auto whitespace-normal text-center leading-tight"
            >
              {authLoading ? '...' : '로그인 / ログイン'}
            </Button>
            <Button
              type="button"
              onClick={handleSignUp}
              className="w-full sm:w-auto bg-[#879977] hover:bg-[#738563] text-white font-bold text-sm sm:text-lg px-2 sm:px-6 py-2.5 sm:py-3 h-auto whitespace-normal text-center leading-tight"
            >
              신규가입 / 新規登録
            </Button>
          </div>
        </div>
      </header>

      {/* ファーストビュー（サービス説明 ＋ NOELCAFE 3ヶ月無料案内） */}
      <section className="border-b border-[#e6dfd5] bg-gradient-to-b from-[#f8f3ec] to-[#fdfbf7]">
        <div className="max-w-[1000px] mx-auto px-4 py-8 sm:px-6 sm:py-12">
          <div className="text-center max-w-[780px] mx-auto">
            <p className="inline-block px-3.5 py-1 rounded-full bg-[#efe7dc] text-[#7a5c4d] text-xs sm:text-sm font-bold tracking-wide mb-4">
              ☕️ 한일 느린 편지 공간 · 日韓の穏やかな文通空間
            </p>

            <h2 className="text-2xl sm:text-4xl font-bold text-[#4a3b32] leading-snug mb-3">
              36時間かけて届く、日韓の手紙の純喫茶。
            </h2>
            <p className="text-lg sm:text-2xl font-bold text-[#6e584a] leading-snug mb-5">
              36시간 뒤에 도착하는 한일 편지, 순카페.
            </p>

            <p className="text-sm sm:text-base text-[#5c4d44] leading-relaxed mb-2">
              即レスも、マッチングアプリの軽さもいらない大人のための文通空間。
              <br className="hidden sm:inline" />
              翻訳機能つきで、母国語のまま日本と韓国の相手と月10通まで手紙を交わせます。
            </p>
            <p className="text-sm sm:text-base text-[#7a695f] leading-relaxed mb-7">
              빠른 답장도 가벼운 앱도 없는 차분한 펜팔 공간.
              <br className="hidden sm:inline" />
              번역 기능으로 모국어 그대로 일본·한국 친구와 매월 최대 10통의 편지를 나눠보세요.
            </p>
          </div>

          {/* NOELCAFE 3ヶ月無料キャンペーン案内カード */}
          <div className="max-w-[760px] mx-auto bg-white border-2 border-[#879977] rounded-2xl p-5 sm:p-7 shadow-sm mb-8">
            <div className="flex flex-col items-center text-center">
              <span className="inline-block px-3 py-1 rounded-full bg-[#879977] text-white text-xs sm:text-sm font-bold mb-3">
                🎁 WINTER GIFT · 선착순 50명 / 先着50名限定 (~2027/2/28)
              </span>

              <h3 className="text-xl sm:text-2xl font-bold text-[#4a3b32] mb-1">
                今だけ「3ヶ月無料」で始められます
              </h3>
              <p className="text-base sm:text-lg font-bold text-[#6e584a] mb-4">
                지금 시작하시면 ‘3개월 무료’로 이용하실 수 있어요
              </p>

              {/* クーポンコード表示 ＋ コピーボタン */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-3 w-full sm:w-auto bg-[#f8f4ee] border border-[#e2d7c8] rounded-xl px-4 py-3 mb-4">
                <span className="text-xs sm:text-sm text-[#7a5c4d] font-medium">
                  결제 시 입력 코드 / 決済時入力コード
                </span>
                <div className="flex items-center gap-2.5">
                  <code className="text-lg sm:text-xl font-bold tracking-widest text-[#4a3b32] bg-white px-3 py-1 rounded border border-[#d9cbb8]">
                    NOELCAFE
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="px-3 py-1.5 rounded-md bg-[#4a3b32] hover:bg-[#382c25] text-white text-xs sm:text-sm font-bold transition-colors whitespace-nowrap"
                  >
                    {copied ? '복사됨 ✓ / コピー済 ✓' : '복사 / コピー'}
                  </button>
                </div>
              </div>

              <Button
                type="button"
                onClick={handleSignUp}
                className="w-full sm:w-auto min-w-[280px] bg-[#879977] hover:bg-[#738563] text-white font-bold text-base sm:text-lg px-8 py-4 h-auto rounded-xl shadow-sm whitespace-normal text-center leading-snug mb-3"
              >
                3ヶ月無料で入店する / 3개월 무료로 입장하기
              </Button>

              <p className="text-xs sm:text-sm text-[#7a695f] leading-relaxed">
                ※ 決済画面でコード入力すると<strong>3ヶ月間 0円</strong>になります。期間内の解約なら料金は一切かかりません。
                <br />
                ※ 결제 화면에서 코드 입력 시 <strong>3개월간 0원</strong>이며, 기간 내 해지 시 요금이 부과되지 않습니다.
              </p>
            </div>
          </div>

          {/* 3つの安心・特徴ポイント */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white/90 border border-[#e6dfd5] rounded-xl p-5 shadow-sm">
              <div className="text-2xl mb-2">⏱</div>
              <h3 className="font-bold text-[#4a3b32] text-base sm:text-lg mb-1">
                36時間配送 / 36시간 배송
              </h3>
              <p className="text-sm text-[#5c4d44] leading-relaxed">
                即レスのプレッシャーなし。月10通まで自分のペースで丁寧に言葉を綴れます。
                <span className="block text-[#7a695f] mt-1">
                  빠른 답장 부담 없이, 매월 10통까지 내 속도로 마음을 전해요.
                </span>
              </p>
            </div>

            <div className="bg-white/90 border border-[#e6dfd5] rounded-xl p-5 shadow-sm">
              <div className="text-2xl mb-2">🌐</div>
              <h3 className="font-bold text-[#4a3b32] text-base sm:text-lg mb-1">
                翻訳機能つき / 번역 기능 지원
              </h3>
              <p className="text-sm text-[#5c4d44] leading-relaxed">
                1日10回まで翻訳OK。外国語に自信がなくても母国語のまま安心してやり取りできます。
                <span className="block text-[#7a695f] mt-1">
                  하루 10회 번역 지원으로 외국어가 서툴러도 모국어 그대로 OK.
                </span>
              </p>
            </div>

            <div className="bg-white/90 border border-[#e6dfd5] rounded-xl p-5 shadow-sm">
              <div className="text-2xl mb-2">☕️</div>
              <h3 className="font-bold text-[#4a3b32] text-base sm:text-lg mb-1">
                期間内解約0円 / 기간 내 해지 0원
              </h3>
              <p className="text-sm text-[#5c4d44] leading-relaxed">
                まずは3ヶ月じっくりお試し。合わなければ無料期間中にいつでも解約できます。
                <span className="block text-[#7a695f] mt-1">
                  먼저 3개월 편하게 체험하고, 맞지 않으면 무료 기간 내 언제든 해지 가능해요.
                </span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 初期メンバー（ユーザー一覧） */}
      <div className="max-w-[1000px] mx-auto px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-6 sm:mb-10 pb-4 sm:pb-6 border-b border-[#e6dfd5]">
          <h2 className="text-2xl sm:text-3xl font-bold text-[#4a3b32] mb-2">
            초기 멤버 모집 중 (선착순 50명) / 初期メンバー募集中（先着50名）
          </h2>
          <p className="text-sm sm:text-base text-[#7a695f]">
            入店すると、こちらで手紙を待っているメンバーへすぐ最初の一通を送れます。 / 입장 후 이곳에서 기다리는 멤버에게 바로 첫 편지를 보낼 수 있어요.
          </p>
        </div>

        {loading ? (
          <div className="text-center text-[#a39891] text-lg sm:text-xl py-10">
            데이터를 불러오는 중입니다... / 読み込み中...
          </div>
        ) : users.length === 0 ? (
          <div className="text-center text-[#a39891] text-lg sm:text-xl py-10">
            등록된 사용자가 없습니다. / 登録されたユーザーがいません。
          </div>
        ) : (
          <div className="space-y-6 sm:space-y-8">
            {users.map((user) => {
              const isKo = user.native_language === 'ko' || user.native_language === 'Korean';
              const isJa = user.native_language === 'ja' || user.native_language === 'Japanese';
              const flagEmoji = isKo ? '🇰🇷' : isJa ? '🇯🇵' : '';

              const bgGradient = isKo
                ? 'bg-gradient-to-br from-white to-blue-50/50'
                : isJa
                ? 'bg-gradient-to-br from-white to-red-50/50'
                : 'bg-white';

              return (
                <div
                  key={user.id}
                  className={`relative overflow-hidden ${bgGradient} p-5 sm:p-8 rounded-2xl shadow-sm border border-[#e6dfd5] hover:shadow-md transition-shadow flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-0`}
                >
                  <div className="w-full sm:w-[200px] border-b sm:border-b-0 sm:border-r border-[#efebe3] pb-4 sm:pb-0 sm:pr-6 sm:mr-6 flex-shrink-0 flex flex-row sm:flex-col items-center justify-start sm:justify-center gap-3 relative z-10">
                    {flagEmoji && (
                      <div className="text-4xl sm:hidden flex-shrink-0 drop-shadow-sm">
                        {flagEmoji}
                      </div>
                    )}
                    {user.mbti && (
                      <span className="inline-block px-3 py-1 sm:px-4 sm:py-2 bg-[#f0e6dd] text-[#7a5c4d] font-bold rounded-full text-center text-sm sm:text-lg w-fit shadow-sm flex-shrink-0">
                        {user.mbti}
                      </span>
                    )}
                    <span
                      className="font-bold text-[#4a3b32] text-xl sm:text-2xl truncate sm:text-center sm:w-full"
                      title={user.nickname}
                    >
                      {user.nickname}
                    </span>
                  </div>

                  {flagEmoji && (
                    <div className="hidden sm:block text-[64px] z-10 mr-8 flex-shrink-0 drop-shadow-sm">
                      {flagEmoji}
                    </div>
                  )}

                  <div className="flex-1 min-w-0 relative z-10 w-full">
                    <p className="text-[#5c4d44] text-base sm:text-xl leading-relaxed whitespace-pre-wrap break-words">
                      {user.bio || '자기소개가 없습니다. / 自己紹介がありません。'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ページ下部の結びCTA */}
        <div className="mt-10 sm:mt-12 text-center bg-[#f4efe8] border border-[#e6dfd5] rounded-2xl p-6 sm:p-8">
          <p className="text-base sm:text-lg font-bold text-[#4a3b32] mb-1">
            急かされない日韓文通、まずは3ヶ月無料で試してみませんか？
          </p>
          <p className="text-sm sm:text-base text-[#6e584a] mb-5">
            서두르지 않는 한일 펜팔, 먼저 3개월 무료로 시작해 보세요. (코드: NOELCAFE)
          </p>
          <Button
            type="button"
            onClick={handleSignUp}
            className="w-full sm:w-auto min-w-[260px] bg-[#879977] hover:bg-[#738563] text-white font-bold text-base sm:text-lg px-8 py-4 h-auto rounded-xl shadow-sm whitespace-normal text-center leading-snug"
          >
            3ヶ月無料で入店する / 3개월 무료로 입장하기
          </Button>
        </div>
      </div>
    </main>
  );
}