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

  // 💡 【会員の動線】ログインボタン：マジックリンクを送信して /letters へ
  const handleLogin = async () => {
    // 💡 1. 空白だけの入力を弾く（トリミング）
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      alert('이메일을 입력해주세요. / メールアドレスを入力してください。');
      return;
    }

    // 💡 2. メールアドレスの形式チェック（正規表現）
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      alert('올바른 이메일 형식이 아닙니다. / 正しいメールアドレスの形式で入力してください。');
      return;
    }

    setAuthLoading(true);

    try {
      // 1. 💡 事前に profiles テーブルを確認し、退会済みのユーザーかチェック
      const { data: profile } = await supabase
        .from('profiles')
        .select('is_deleted')
        .eq('email', trimmedEmail)
        .maybeSingle();

      // プロフィールが存在し、is_deleted が true の場合はログインをブロック
      if (profile && profile.is_deleted) {
        alert('등록되지 않은 이메일입니다. 신규가입을 진행해주세요.\n/ 登録されていないメールアドレスです。「新規登録」を行ってください。');
        setAuthLoading(false);
        return;
      }

      // 2. 問題なければマジックリンク送信
      const { error } = await supabase.auth.signInWithOtp({
        email: trimmedEmail,
        options: {
          emailRedirectTo: `${window.location.origin}/letters`,
          shouldCreateUser: false, // 未登録メールをブロック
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

  // 💡 【非会員の動線】新規登録ボタン：まずは単に利用規約ページへ遷移！
  const handleSignUp = () => {
    router.push('/terms');
  };

  return (
    <main className="min-h-screen w-full overflow-x-hidden bg-[#fdfbf7]">
      
      <header className="flex flex-col md:flex-row justify-between items-center gap-4 md:gap-6 px-4 py-5 md:px-8 md:py-6 bg-[#f4efe8] border-b border-[#e6dfd5]">
        {/* 💡 whitespace-nowrap で文字が縦に潰れるのを防ぎます */}
        <h1 className="text-2xl sm:text-3xl font-bold text-[#4a3b32] whitespace-nowrap">
          순카페 (純喫茶)
        </h1>
        
        {/* 💡 画面が狭いときは縦並び（flex-col）、広いときは横並び（sm:flex-row）に自動で切り替わるように設定 */}
        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 items-center w-full md:w-auto">
          <input 
            type="email" 
            placeholder="이메일 / メールアドレス" 
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={254} // 💡 セキュリティ対策：長すぎる入力をブロック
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

      <div className="max-w-[1000px] mx-auto px-4 py-8 sm:px-6 sm:py-12">
        
        <h2 className="text-2xl sm:text-3xl font-bold text-[#4a3b32] mb-6 sm:mb-10 pb-4 sm:pb-6 border-b border-[#e6dfd5]">
          유저 목록 / ユーザー一覧
        </h2>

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
                    <span className="font-bold text-[#4a3b32] text-xl sm:text-2xl truncate sm:text-center sm:w-full" title={user.nickname}>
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
      </div>
    </main>
  );
}