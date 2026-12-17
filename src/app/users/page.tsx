'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { createClient } from '@/utils/supabase/client';

function UsersContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = createClient();

  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isVerifying, setIsVerifying] = useState(false);
  
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [myNativeLanguage, setMyNativeLanguage] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    const initializePage = async () => {
      setLoading(true);

      const sessionId = searchParams.get('session_id');
      if (sessionId) {
        setIsVerifying(true);
        try {
          await fetch('/api/stripe/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ session_id: sessionId }),
          });
          window.history.replaceState(null, '', '/users');
        } catch (err) {
          console.error('Verify error:', err);
        }
        if (isMounted) setIsVerifying(false);
      }

      // 💡 認証セッションの取得を数回リトライするロジック
      let user = null;
      for (let i = 0; i < 3; i++) {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          user = session.user;
          break;
        }
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      if (!user) {
        await supabase.auth.signOut();
        if (isMounted) window.location.href = '/'; 
        return;
      }

      const { data: myProfile, error: profileError } = await supabase
        .from('profiles')
        .select('nickname, is_deleted, native_language')
        .eq('id', user.id)
        .maybeSingle(); 
      
      // 💡 未決済（profilesにデータが存在しない）場合はログアウトしてトップページ(/)へ強制送還
      if (profileError || !myProfile) {
        await supabase.auth.signOut();
        if (isMounted) window.location.href = '/';
        return;
      }

      // 💡 退会済みアカウントの場合もログアウトしてトップページ(/)へ強制送還
      if (myProfile.is_deleted) {
        alert('탈퇴한 계정입니다.\n\n退会済みのアカウントです。');
        await supabase.auth.signOut();
        if (isMounted) window.location.href = '/';
        return;
      }

      // 💡 決済済みだがニックネームが未登録の場合のみプロフィール作成画面へ移動
      if (!myProfile.nickname || myProfile.nickname.trim() === '') {
        window.location.href = '/profile/new';
        return;
      }

      if (isMounted) {
        setMyUserId(user.id);
        setMyNativeLanguage(myProfile.native_language);
      }

      const { data: blocks } = await supabase
        .from('blocks')
        .select('blocked_id')
        .eq('blocker_id', user.id);
      
      const blockedIds = new Set((blocks || []).map(b => b.blocked_id));

      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .neq('is_deleted', true) 
        .order('updated_at', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false });
      
      if (!error && data && isMounted) {
        const filteredUsers = data.filter(u => !blockedIds.has(u.id) && u.nickname && u.nickname.trim() !== '');
        setUsers(filteredUsers);
      }
      
      if (isMounted) setLoading(false);
    };

    initializePage();

    return () => { isMounted = false; };
  }, [router, searchParams, supabase]);

  if (isVerifying) {
    return (
      <main className="min-h-screen w-full bg-[#fdfbf7] flex justify-center items-center px-4">
        <p className="text-xl sm:text-2xl text-[#4a3b32] font-bold animate-pulse text-center">결제 확인 중... / 決済確認中...</p>
      </main>
    );
  }

  return (
    <>
      <header className="flex flex-wrap justify-between items-center gap-3 px-4 py-4 sm:px-8 sm:py-6 bg-[#f4efe8] border-b border-[#e6dfd5]">
        <h1 
          className="text-xl sm:text-3xl font-bold text-[#4a3b32] cursor-pointer whitespace-nowrap"
          onClick={() => router.push('/')}
        >
          순카페 (純喫茶)
        </h1>
        
        <div className="flex gap-3 sm:gap-4 items-center">
          <Button 
            onClick={() => router.push('/letters')}
            className="bg-[#879977] hover:bg-[#738563] text-white font-bold text-sm sm:text-lg px-4 py-2 sm:px-6 sm:py-3 h-auto whitespace-nowrap"
          >
            수신함 / 受信箱
          </Button>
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
              const isKo = user.native_language === 'Korean' || user.native_language === 'ko';
              const isJa = user.native_language === 'Japanese' || user.native_language === 'ja';
              const flagEmoji = isKo ? '🇰🇷' : isJa ? '🇯🇵' : '☕';
              
              const isSameNative = myNativeLanguage === user.native_language;
              const isMe = myUserId === user.id;
              const isMatchable = !isSameNative && !isMe; 
              
              const bgGradient = isKo 
                ? 'bg-gradient-to-br from-white to-blue-50/50' 
                : isJa 
                ? 'bg-gradient-to-br from-white to-red-50/50' 
                : 'bg-white';

              return (
                <div 
                  key={user.id}
                  onClick={() => {
                    if (isMatchable) {
                      router.push(`/letters/new?receiver_id=${user.id}`);
                    }
                  }}
                  className={`relative overflow-hidden ${bgGradient} p-5 sm:p-8 rounded-2xl shadow-sm border border-[#e6dfd5] transition-all duration-300 flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-0 group
                    ${isMatchable 
                      ? 'hover:shadow-md hover:border-[#879977] hover:-translate-y-1 cursor-pointer' 
                      : 'cursor-default' 
                    }`}
                >
                  {isMe && (
                    <div className="absolute top-4 right-4 bg-[#e6dfd5] text-[#7a5c4d] px-3 py-1 rounded-full text-xs sm:text-sm font-bold z-20">
                      나 / 自分
                    </div>
                  )}

                  <div className="w-full sm:w-[200px] border-b sm:border-b-0 sm:border-r border-[#efebe3] pb-4 sm:pb-0 pr-20 sm:pr-6 sm:mr-6 flex-shrink-0 flex flex-row sm:flex-col items-center justify-start sm:justify-center gap-3 relative z-10">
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
                    <span className={`font-bold text-xl sm:text-2xl truncate sm:text-center sm:w-full transition-colors text-[#4a3b32] ${isMatchable ? 'group-hover:text-[#879977]' : ''}`} title={user.nickname}>
                      {user.nickname}
                    </span>
                  </div>
                  
                  {flagEmoji && (
                    <div className="hidden sm:block text-[64px] z-10 mr-8 flex-shrink-0 drop-shadow-sm">
                      {flagEmoji}
                    </div>
                  )}

                  <div className={`flex-1 min-w-0 relative z-10 w-full ${isMe ? 'sm:pt-4' : ''}`}>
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
    </>
  );
}

export default function Users() {
  return (
    <main className="min-h-screen w-full overflow-x-hidden bg-[#fdfbf7]">
      <Suspense fallback={
        <div className="flex justify-center items-center min-h-screen">
          <p className="text-xl text-[#4a3b32] font-bold">로딩 중... / 読み込み中...</p>
        </div>
      }>
        <UsersContent />
      </Suspense>
    </main>
  );
}