'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { createClient } from '@/utils/supabase/client';

export default function Letters() {
  const router = useRouter();
  const supabase = createClient();
  const [letters, setLetters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [nowTime, setNowTime] = useState(new Date().getTime());

  useEffect(() => {
    let isMounted = true;

    const timer = setInterval(() => {
      setNowTime(new Date().getTime());
    }, 60000);

    const checkAuthAndFetchLetters = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        
        if (!session) {
          window.location.href = '/';
          return;
        }

        const { data: { user }, error: authError } = await supabase.auth.getUser();
        
        if (authError || !user) {
          await supabase.auth.signOut();
          window.location.href = '/';
          return;
        }

        const localSignIn = new Date(session.user.last_sign_in_at || 0).getTime();
        const serverSignIn = new Date(user.last_sign_in_at || 0).getTime();

        if (serverSignIn > localSignIn + 2000) {
          alert('다른 기기에서 로그인이 감지되어 자동 로그아웃됩니다.\n\n別の端末でのログインが検知されたため、自動的にログアウトします。');
          await supabase.auth.signOut();
          window.location.href = '/';
          return;
        }

        const { data: myProfile } = await supabase
          .from('profiles')
          .select('id, nickname, is_deleted')
          .eq('id', user.id)
          .maybeSingle();

        // 💡 未決済（profilesにデータが存在しない）場合はログアウトしてトップページ(/)へ強制送還
        if (!myProfile) {
          await supabase.auth.signOut();
          window.location.href = '/';
          return;
        }

        // 💡 退会済みアカウントの場合もログアウトしてトップページ(/)へ強制送還
        if (myProfile.is_deleted) {
          alert('탈퇴한 계정입니다.\n\n退会済みのアカウントです。');
          await supabase.auth.signOut();
          window.location.href = '/';
          return;
        }

        // 💡 決済済みだがプロフィール（ニックネーム）が未作成の場合はプロフィール作成画面へ
        if (!myProfile.nickname) {
          window.location.href = '/profile/new';
          return;
        }

        const blockedIds = new Set<string>();
        const { data: blocks } = await supabase.from('blocks').select('blocked_id').eq('blocker_id', user.id);
        if (blocks) blocks.forEach(block => blockedIds.add(block.blocked_id));

        const { data: lettersData, error: lettersError } = await supabase
          .from('letters')
          .select('*')
          .eq('receiver_id', user.id)
          .order('created_at', { ascending: false });
        
        if (lettersError) throw new Error(lettersError.message);

        if (lettersData && lettersData.length > 0) {
          const filteredLetters = lettersData.filter(letter => !blockedIds.has(letter.sender_id));

          if (filteredLetters.length === 0) {
            if (isMounted) setLetters([]);
          } else {
            const senderIds = Array.from(new Set(filteredLetters.map(l => l.sender_id)));
            
            const { data: profilesData, error: profilesError } = await supabase
              .from('profiles')
              .select('id, nickname, is_deleted, native_language')
              .in('id', senderIds);
              
            if (profilesError) throw new Error(profilesError.message);

            const profileMap: Record<string, { nickname: string, is_deleted: boolean, native_language: string }> = {};
            if (profilesData) {
              profilesData.forEach(p => {
                profileMap[p.id] = { nickname: p.nickname, is_deleted: p.is_deleted, native_language: p.native_language || 'ko' };
              });
            }

            const enrichedLetters = filteredLetters.map(letter => {
              const profile = profileMap[letter.sender_id];
              const senderName = profile?.is_deleted 
                ? '탈퇴한 유저 / 退会したユーザー' 
                : (profile?.nickname || '이름 없음 (名無し)');
                
              return { ...letter, sender_name: senderName, sender_native: profile?.native_language };
            });
            
            if (isMounted) setLetters(enrichedLetters);
          }
        }
      } catch (err: any) {
        console.error(err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    checkAuthAndFetchLetters();
    return () => { 
      isMounted = false; 
      clearInterval(timer);
    };
  }, [supabase, router]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/');
  };

  const handleDeleteAccount = async () => {
    const confirmDelete = window.confirm('정말로 탈퇴하시겠습니까? 결제가 취소되며, 더 이상 새로운 편지를 받을 수 없습니다.\n\n本当に退会しますか？決済がキャンセルされ、新しい手紙を受け取ることができなくなります。');
    if (!confirmDelete) return;
    setIsDeleting(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setIsDeleting(false);
        return;
      }
      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${session.access_token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || '탈퇴 처리 실패 / 退会処理に失敗しました');
      
      alert('탈퇴 처리가 완료되었습니다. 이용해 주셔서 감사합니다.\n\n退会処理が完了しました。ご利用ありがとうございました。');
      await supabase.auth.signOut();
      router.push('/');
    } catch (error: any) {
      console.error(error);
      alert(`탈퇴 실패 / 退会失敗: ${error.message}`);
      setIsDeleting(false);
    }
  };

  const formatDate = (dateString: string) => {
    try {
      const dateObj = new Date(dateString);
      return `${dateObj.getFullYear()}.${String(dateObj.getMonth() + 1).padStart(2, '0')}.${String(dateObj.getDate()).padStart(2, '0')}`;
    } catch { return '날짜 불명 / 日付不明'; }
  };

  if (isDeleting) {
    return (
      <main className="min-h-screen w-full bg-[#fdfbf7] flex justify-center items-center px-4">
        <p className="text-lg sm:text-xl text-red-600 font-bold animate-pulse text-center">
          회원 탈퇴 처리 중입니다... / 退会処理を実行中です...
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen w-full overflow-x-hidden bg-[#fdfbf7]">
      <header className="flex flex-col lg:flex-row justify-between items-center gap-4 lg:gap-6 px-4 py-4 sm:px-6 lg:px-8 lg:py-6 bg-[#f4efe8] border-b border-[#e6dfd5]">
        <div className="flex justify-between sm:justify-center lg:justify-start items-center gap-3 sm:gap-4 w-full lg:w-auto">
          <h1 
            className="text-xl sm:text-3xl font-bold text-[#4a3b32] cursor-pointer whitespace-nowrap" 
            onClick={() => router.push('/users')}
          >
            순카페 (純喫茶)
          </h1>
          <Button 
            variant="outline" 
            className="border-red-300 text-red-500 font-bold hover:bg-red-50 text-xs sm:text-base lg:text-lg px-3 py-1.5 sm:px-5 sm:py-2.5 lg:px-6 lg:py-3 h-auto whitespace-nowrap" 
            onClick={handleDeleteAccount}
          >
            회원 탈퇴 / 退会
          </Button>
        </div>
        
        <div className="grid grid-cols-2 sm:flex gap-2 sm:gap-3 lg:gap-4 items-center w-full lg:w-auto sm:flex-wrap sm:justify-center">
          <Button 
            variant="outline" 
            className="col-span-2 sm:col-span-1 border-[#4a3b32] text-[#4a3b32] font-bold hover:bg-[#efebe3] text-sm sm:text-base lg:text-lg px-3 py-2.5 sm:px-5 sm:py-2.5 lg:px-6 lg:py-3 h-auto whitespace-normal text-center leading-tight" 
            onClick={() => router.push('/users')}
          >
            펜팔 찾기 / 文通相手を探す
          </Button>
          <Button 
            variant="outline" 
            className="border-[#4a3b32] text-[#4a3b32] font-bold hover:bg-[#efebe3] text-xs sm:text-base lg:text-lg px-2 py-2.5 sm:px-5 sm:py-2.5 lg:px-6 lg:py-3 h-auto whitespace-normal text-center leading-tight" 
            onClick={() => router.push('/profile')}
          >
            프로필 설정 / プロフィール設定
          </Button>
          <Button 
            className="bg-[#4a3b32] hover:bg-[#362b24] text-white font-bold text-xs sm:text-base lg:text-lg px-2 py-2.5 sm:px-5 sm:py-2.5 lg:px-6 lg:py-3 h-auto whitespace-normal text-center leading-tight" 
            onClick={handleLogout}
          >
            로그아웃 / ログアウト
          </Button>
        </div>
      </header>

      <div className="max-w-[1000px] mx-auto px-4 py-8 sm:px-6 sm:py-12">
        <h2 className="text-2xl sm:text-3xl font-bold text-[#4a3b32] mb-6 sm:mb-10 pb-4 sm:pb-6 border-b border-[#e6dfd5]">
          수신함 / 受信箱
        </h2>

        {loading ? (
          <div className="space-y-4 sm:space-y-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse flex items-center gap-4 sm:gap-6 bg-white p-5 sm:p-8 rounded-2xl border border-[#e6dfd5]">
                <div className="w-12 h-12 sm:w-14 sm:h-14 bg-[#f0e6dd] rounded-full flex-shrink-0"></div>
                <div className="flex-1 space-y-3 sm:space-y-4 py-1 sm:py-2">
                  <div className="h-4 sm:h-5 bg-[#f0e6dd] rounded w-1/3 mb-2"></div>
                  <div className="h-3.5 sm:h-4 bg-[#f0e6dd] rounded w-2/3"></div>
                </div>
              </div>
            ))}
          </div>
        ) : letters.length === 0 ? (
          <div className="text-center py-14 sm:py-20 px-4 bg-white rounded-2xl border border-[#e6dfd5] shadow-sm">
            <div className="text-5xl sm:text-7xl mb-4 sm:mb-6 drop-shadow-sm">📭</div>
            <h3 className="text-lg sm:text-2xl font-bold text-[#4a3b32] mb-2 sm:mb-3">아직 도착한 편지가 없습니다.</h3>
            <p className="text-[#a39891] text-sm sm:text-lg">まだ手紙は届いていません。</p>
          </div>
        ) : (
          <div className="space-y-4 sm:space-y-6">
            {letters.map((letter) => {
              const isKo = letter.sender_native === 'ko' || letter.sender_native === 'Korean';
              const isJa = letter.sender_native === 'ja' || letter.sender_native === 'Japanese';
              const flagEmoji = isKo ? '🇰🇷' : isJa ? '🇯🇵' : '☕';

              const sendTime = new Date(letter.created_at).getTime();
              const unlockTime = sendTime + (36 * 60 * 60 * 1000);
              const isLocked = nowTime < unlockTime;
              
              const remainingMs = unlockTime - nowTime;
              const remainingHours = Math.floor(remainingMs / (1000 * 60 * 60));
              const remainingMinutes = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));

              return (
                <div 
                  key={letter.id} 
                  className={`group bg-white p-4 sm:p-8 rounded-2xl shadow-sm border border-[#e6dfd5] transition-all duration-300 flex gap-3.5 sm:gap-6 items-center 
                    ${isLocked ? 'opacity-80 cursor-not-allowed bg-[#faf8f5]' : 'hover:shadow-md hover:border-[#879977] hover:-translate-y-1 cursor-pointer'}`}
                  onClick={() => {
                    if (isLocked) {
                      alert(`아직 개봉할 수 없습니다. 개봉까지 ${remainingHours}시간 ${remainingMinutes}분 남았습니다.\n\nまだ開封できません。開封まであと ${remainingHours}時間 ${remainingMinutes}分 残っています。`);
                      return;
                    }
                    router.push(`/letters/${letter.id}`);
                  }}
                >
                  <div className={`w-12 h-12 sm:w-14 sm:h-14 ${isLocked ? 'bg-[#e6dfd5]' : 'bg-[#f4efe8] group-hover:bg-[#eaf0e6]'} transition-colors rounded-full flex items-center justify-center text-2xl sm:text-4xl flex-shrink-0 drop-shadow-sm`}>
                    {isLocked ? '⏳' : flagEmoji}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-baseline gap-2">
                      <p className={`font-bold text-lg sm:text-2xl truncate ${isLocked ? 'text-[#a39891]' : 'text-[#4a3b32]'}`}>
                        {letter.sender_name}
                      </p>
                      <span className={`text-xs sm:text-sm font-semibold tracking-wider sm:tracking-widest font-mono flex-shrink-0 whitespace-nowrap ${isLocked ? 'text-[#a39891]' : 'text-[#879977]'}`}>
                        {formatDate(letter.created_at)}
                      </span>
                    </div>
                    {isLocked ? (
                      <p className="text-[#c97a7e] font-bold text-sm sm:text-lg mt-1.5 sm:mt-2 leading-snug break-words">
                        개봉까지 {remainingHours}시간 {remainingMinutes}분 남음 / 開封まで {remainingHours}時間 {remainingMinutes}分
                      </p>
                    ) : (
                      <p className="text-[#a39891] text-sm sm:text-lg mt-1.5 sm:mt-2 font-medium leading-snug break-words">
                        새로운 편지가 도착했습니다. / 新しい手紙が届きました ✉
                      </p>
                    )}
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