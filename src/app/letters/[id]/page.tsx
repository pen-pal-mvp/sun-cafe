'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { createClient } from '@/utils/supabase/client';

export default function LetterDetail() {
  const router = useRouter();
  const params = useParams();
  const letterId = params.id as string;
  const supabase = createClient();

  const [letter, setLetter] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  const [isTranslating, setIsTranslating] = useState(false);
  const [translatedText, setTranslatedText] = useState<string | null>(null);
  
  // 読み手（自分）の母国語を保存するState
  const [viewerNativeLanguage, setViewerNativeLanguage] = useState<string>('ja');

  // 💡 追加: 現在時刻を保存するState (36時間ロック判定用)
  const [nowTime, setNowTime] = useState(new Date().getTime());
  const [isLocked, setIsLocked] = useState(false);
  const [remainingTimeInfo, setRemainingTimeInfo] = useState({ hours: 0, minutes: 0 });

  const dummyData: Record<string, any> = {
    'dummy-1': {
      id: 'dummy-1',
      sender_id: 'dummy-sender-1',
      sender_name: '지은 (Ji-eun)',
      sender_native: 'ko',
      // 💡 ダミーデータも「今」より前に送信されたように調整
      created_at: new Date(Date.now() - 40 * 60 * 60 * 1000).toISOString(), // 40時間前（開封可能）
      content: '안녕하세요! 일본 문화에 관심이 많아요. 같이 언어 교환해요! / こんにちは！日本文化に興味があります。一緒に言語交換しましょう！\n\n앞으로 잘 부탁드립니다. / これからよろしくお願いします。',
      is_deleted: false
    },
    'dummy-2': {
      id: 'dummy-2',
      sender_id: 'dummy-sender-2',
      sender_name: '민수 (Min-su)',
      sender_native: 'ko',
      created_at: new Date(Date.now() - 86400000).toISOString(), // 24時間前（まだロック中！）
      content: '도쿄 여행을 계획 중입니다. 맛집을 추천해주실 수 있나요? / 東京旅行を計画中です。美味しいお店をおすすめしてもらえますか？\n\n스시를 아주 좋아합니다! / 寿司が大好きです！',
      is_deleted: false
    },
    'dummy-3': {
      id: 'dummy-3',
      sender_id: 'dummy-sender-3',
      sender_name: '켄타 (Kenta)',
      sender_native: 'ja',
      created_at: new Date(Date.now() - 172800000).toISOString(),
      content: '처음 뵙겠습니다! 최근 한국어 공부를 시작했습니다. / はじめまして！最近韓国語の勉強を始めました。\n\n아직 서툴지만 잘 부탁드립니다. / まだ下手ですがよろしくお願いします。',
      is_deleted: false
    }
  };

  useEffect(() => {
    // 💡 タイマー設定：1分ごとに現在時刻を更新してロック状態をチェック
    const timer = setInterval(() => {
      setNowTime(new Date().getTime());
    }, 60000);

    const fetchLetterDetail = async () => {
      try {
        let fetchedLetterData = null;
        let senderProfile = null;

        if (letterId.startsWith('dummy-')) {
          fetchedLetterData = dummyData[letterId] || null;
          senderProfile = {
            nickname: fetchedLetterData?.sender_name,
            is_deleted: fetchedLetterData?.is_deleted,
            native_language: fetchedLetterData?.sender_native
          };
          if (!fetchedLetterData) {
            setLoading(false);
            return;
          }
        } else {
          const { data: { user } } = await supabase.auth.getUser();
          
          if (!user) {
            alert('로그인 세션이 없습니다. / ログインセッションがありません。');
            router.push('/');
            return;
          }

          const { data: letterData, error: letterError } = await supabase
            .from('letters')
            .select('*')
            .eq('id', letterId)
            .eq('receiver_id', user.id)
            .single();

          if (letterError || !letterData) {
            throw new Error('편지를 찾을 수 없습니다. / 手紙が見つかりません。');
          }
          fetchedLetterData = letterData;

          // 送信者のプロフィール情報を取得
          const { data: profileData } = await supabase
            .from('profiles')
            .select('nickname, is_deleted, native_language')
            .eq('id', letterData.sender_id)
            .single();
          senderProfile = profileData;

          // 読み手（自分）のプロフィール情報を取得して母国語をセット
          const { data: viewerData } = await supabase
            .from('profiles')
            .select('native_language')
            .eq('id', user.id)
            .single();
            
          if (viewerData?.native_language) {
            setViewerNativeLanguage(viewerData.native_language);
          }
        }

        // 💡 ここで 36時間ロックの判定を行う！
        const sendTime = new Date(fetchedLetterData.created_at).getTime();
        const unlockTime = sendTime + (36 * 60 * 60 * 1000); // 36時間後
        const currentTime = new Date().getTime();
        
        if (currentTime < unlockTime) {
          // まだ36時間経っていない場合
          setIsLocked(true);
          const remainingMs = unlockTime - currentTime;
          setRemainingTimeInfo({
            hours: Math.floor(remainingMs / (1000 * 60 * 60)),
            minutes: Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60))
          });
        }

        setLetter({
          ...fetchedLetterData,
          sender_name: senderProfile?.is_deleted ? '탈퇴한 유저 / 退会したユーザー' : (senderProfile?.nickname || '이름 없음 (名無し)'),
          is_deleted: senderProfile?.is_deleted || false,
          sender_native: senderProfile?.native_language || 'ko'
        });

      } catch (error: any) {
        console.error(error);
        alert(error.message);
        router.push('/letters');
      } finally {
        setLoading(false);
      }
    };

    if (letterId) {
      fetchLetterDetail();
    }

    return () => clearInterval(timer);
  }, [letterId, supabase, router]);

  // 💡 ロック中も、時間が経つごとに残り時間を再計算する副作用
  useEffect(() => {
    if (letter && isLocked) {
      const sendTime = new Date(letter.created_at).getTime();
      const unlockTime = sendTime + (36 * 60 * 60 * 1000);
      
      if (nowTime >= unlockTime) {
        setIsLocked(false); // 36時間経ったら自動的にロック解除！
      } else {
        const remainingMs = unlockTime - nowTime;
        setRemainingTimeInfo({
          hours: Math.floor(remainingMs / (1000 * 60 * 60)),
          minutes: Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60))
        });
      }
    }
  }, [nowTime, letter, isLocked]);

  const handleBlock = async () => {
    if (!letter?.sender_id || letter.sender_id.startsWith('dummy-')) {
      alert('【개발 모드】 더미 데이터는 차단할 수 없습니다. / 【開発モード】ダミーデータはブロックできません。');
      return;
    }

    const confirmBlock = window.confirm(`정말로 ${letter.sender_name}님을 차단하시겠습니까? / 本当に ${letter.sender_name} さんをブロックしますか？`);
    if (!confirmBlock) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from('blocks')
        .insert({
          blocker_id: user.id,
          blocked_id: letter.sender_id
        });

      if (error) {
        if (error.code === '23505') {
          alert('이미 차단한 사용자입니다. / すでにブロックしているユーザーです。');
        } else {
          throw error;
        }
      } else {
        alert('차단되었습니다. / ブロックしました。');
        router.push('/letters');
      }
    } catch (error: any) {
      console.error('Block Error:', error);
      alert(`차단 실패 / ブロック失敗: ${error.message}`);
    }
  };

  const handleTranslate = async () => {
    if (!letter?.content) return;
    
    setIsTranslating(true);
    
    try {
      const res = await fetch('/api/translate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          text: letter.content,
          target_language: viewerNativeLanguage
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || '번역 요청에 실패했습니다. / 翻訳リクエストに失敗しました。');
      }

      setTranslatedText(data.translatedText);
    } catch (error: any) {
      console.error('Translate API Error:', error);
      alert(error.message || '번역 중 오류가 발생했습니다. / 翻訳中にエラーが発生しました。');
    } finally {
      setIsTranslating(false);
    }
  };

  const formatDate = (dateString: string) => {
    try {
      const dateObj = new Date(dateString);
      return `${dateObj.getFullYear()}.${String(dateObj.getMonth() + 1).padStart(2, '0')}.${String(dateObj.getDate()).padStart(2, '0')} ${String(dateObj.getHours()).padStart(2, '0')}:${String(dateObj.getMinutes()).padStart(2, '0')}`;
    } catch {
      return '날짜 불명 / 日付不明';
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen w-full bg-[#fdfbf7] flex justify-center items-center px-4">
        <p className="text-lg sm:text-xl text-[#4a3b32] font-bold text-center">
          편지 읽어오는 중... / 手紙を読み込み中...
        </p>
      </main>
    );
  }

  if (!letter) {
    return (
      <main className="min-h-screen w-full bg-[#fdfbf7] flex flex-col justify-center items-center gap-5 px-4 text-center">
        <p className="text-xl sm:text-2xl text-[#4a3b32] font-bold">
          편지를 찾을 수 없습니다. / 手紙が見つかりません。
        </p>
        <Button onClick={() => router.push('/letters')} className="bg-[#879977] text-white font-bold text-base sm:text-xl px-6 py-3 h-auto">
          수신함으로 돌아가기 / 受信箱へ戻る
        </Button>
      </main>
    );
  }

  // 💡 URL直接入力で不正アクセス（まだロック中）してきた場合の表示画面
  if (isLocked) {
    return (
      <main className="min-h-screen w-full bg-[#fdfbf7] flex flex-col justify-center items-center px-4 py-8">
        <div className="bg-white p-6 sm:p-10 rounded-2xl shadow-sm border border-[#e6dfd5] text-center max-w-lg w-full">
          <div className="text-5xl sm:text-6xl mb-4 sm:mb-6 drop-shadow-sm">⏳</div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#4a3b32] mb-4">
            아직 개봉할 수 없습니다.<br/>まだ開封できません。
          </h2>
          <p className="text-[#a39891] text-sm sm:text-lg mb-6 sm:mb-8 leading-relaxed">
            순카페의 편지는 발송 후 36시간이 지나야 개봉할 수 있습니다. 따뜻한 마음으로 조금만 더 기다려주세요.<br/><br/>
            純喫茶の手紙は送信から36時間後に開封可能になります。温かい気持ちでもう少しだけお待ちください。
          </p>
          <div className="bg-[#fdf8f5] py-3 px-4 sm:py-4 sm:px-6 rounded-xl border border-[#f4dfd0] w-full sm:w-auto inline-block mb-6 sm:mb-8">
            <p className="text-[#c97a7e] font-bold text-base sm:text-xl leading-relaxed">
              개봉까지 {remainingTimeInfo.hours}시간 {remainingTimeInfo.minutes}분 남음<br/>
              開封まで {remainingTimeInfo.hours}時間 {remainingTimeInfo.minutes}分
            </p>
          </div>
          <Button onClick={() => router.push('/letters')} className="w-full bg-[#879977] hover:bg-[#738563] text-white font-bold text-base sm:text-xl px-4 py-3.5 sm:px-6 sm:py-4 h-auto">
            수신함으로 돌아가기 / 受信箱へ戻る
          </Button>
        </div>
      </main>
    );
  }

  const isKo = letter.sender_native === 'ko' || letter.sender_native === 'Korean';
  const isJa = letter.sender_native === 'ja' || letter.sender_native === 'Japanese';
  const flagEmoji = isKo ? '🇰🇷' : isJa ? '🇯🇵' : '☕';

  return (
    <main className="min-h-screen w-full overflow-x-hidden bg-[#fdfbf7]">
      <header className="flex flex-wrap justify-between items-center gap-3 px-4 py-4 sm:px-8 sm:py-6 bg-[#f4efe8] border-b border-[#e6dfd5]">
        <h1 
          className="text-xl sm:text-3xl font-bold text-[#4a3b32] cursor-pointer whitespace-nowrap"
          onClick={() => router.push('/users')}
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

      <div className="max-w-[800px] mx-auto px-4 py-6 sm:px-6 sm:py-12">
        <h2 className="text-2xl sm:text-3xl font-bold text-[#4a3b32] mb-6 sm:mb-10 pb-4 sm:pb-6 border-b border-[#e6dfd5]">
          편지 읽기 / 手紙を読む
        </h2>

        <div className="bg-white p-5 sm:p-10 rounded-2xl shadow-sm border border-[#e6dfd5] relative overflow-hidden flex flex-col min-h-[360px] sm:min-h-[500px]">
          
          <div className="border-b-2 border-dashed border-[#e6dfd5] pb-4 sm:pb-6 mb-6 sm:mb-8 flex justify-between items-end flex-wrap gap-3 sm:gap-4">
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-[#a39891] mb-1.5 sm:mb-2">From.</p>
              <div className="flex items-center gap-2.5 sm:gap-3">
                <span className="text-3xl sm:text-4xl drop-shadow-sm flex-shrink-0">{flagEmoji}</span>
                <p className={`text-xl sm:text-3xl font-bold break-words ${letter.is_deleted ? 'text-[#a39891]' : 'text-[#4a3b32]'}`}>
                  {letter.sender_name}
                </p>
              </div>
            </div>
            <p className="text-[#879977] text-xs sm:text-lg font-mono font-semibold tracking-wide whitespace-nowrap">
              {formatDate(letter.created_at)}
            </p>
          </div>

          <div className="flex-1">
            <p className="text-[#5c4d44] text-base sm:text-2xl leading-[1.9] sm:leading-[2.2] whitespace-pre-wrap break-words font-medium">
              {letter.content}
            </p>
          </div>

          <div className="mt-8 sm:mt-12 pt-6 sm:pt-8 border-t-2 border-dashed border-[#e6dfd5]">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-3 sm:gap-4">
              <div className="flex items-center gap-2">
                <span className="text-lg sm:text-xl">🌐</span>
                <p className="text-sm font-bold text-[#a39891]">번역 / 翻訳</p>
              </div>
              
              {!translatedText && (
                <Button 
                  onClick={handleTranslate} 
                  disabled={isTranslating || letter.is_deleted}
                  variant="outline"
                  className={`font-bold text-sm sm:text-base px-4 py-2 h-auto w-full sm:w-auto ${
                    letter.is_deleted 
                      ? 'border-[#e6dfd5] text-[#d3c9c1] cursor-not-allowed' 
                      : 'border-[#d3c9c1] text-[#7a5c4d] hover:bg-[#f4efe8]'
                  }`}
                >
                  {letter.is_deleted ? '번역 불가 / 翻訳不可' : (isTranslating ? '번역 중... / 翻訳中...' : '번역하기 / 翻訳する')}
                </Button>
              )}
            </div>

            {translatedText && (
              <div className="bg-[#fcf9f2] p-4 sm:p-6 rounded-xl border border-[#efebe3]">
                <p className="text-[#7a5c4d] text-base sm:text-xl leading-[1.9] sm:leading-[2.2] whitespace-pre-wrap break-words font-medium">
                  {translatedText}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="mt-6 sm:mt-10 bg-red-50 border border-red-200 rounded-xl p-4 sm:p-6">
          <p className="text-red-700 font-medium mb-3 sm:mb-4 leading-relaxed text-xs sm:text-base">
            ⚠️ <strong>"아직 직접 만나서 신뢰 관계가 형성되지 않은 상대"</strong>로부터 투자, 암호화폐(가상화폐), 부업, 공동 지갑, 금전적인 어려움 등 단 1원이라도 돈과 관련된 이야기가 나오면, 그 즉시 100% 사기라고 판단하고 차단하세요.
          </p>
          <p className="text-red-700 font-medium leading-relaxed text-xs sm:text-base">
            ⚠️ <strong>「まだ直接会って、信頼関係ができていない相手」</strong>から、投資、暗号資産（仮想通貨）、副業、共同財布、お金の困りごとなど、1円でも金銭が絡む話が出たら、その瞬間に100%詐欺だと判断してブロックする。
          </p>
        </div>

        <div className="mt-6 sm:mt-8 flex flex-col sm:flex-row gap-3 sm:gap-4">
          <Button 
            variant="outline"
            onClick={handleBlock}
            disabled={letter.is_deleted}
            className={`w-full sm:w-1/3 border-[#d3c9c1] font-bold text-base sm:text-2xl px-4 py-4 sm:px-6 sm:py-6 h-auto rounded-lg flex items-center justify-center gap-2 ${
              letter.is_deleted ? 'text-[#d3c9c1] cursor-not-allowed' : 'text-[#a39891] hover:bg-[#f4efe8] hover:text-[#4a3b32]'
            }`}
          >
            <span>🚫</span> 차단 / ブロック
          </Button>
          
          <Button 
            onClick={() => router.push(`/letters/${letterId}/reply`)}
            disabled={letter.is_deleted}
            className={`w-full sm:w-2/3 font-bold text-base sm:text-2xl px-4 py-4 sm:px-6 sm:py-6 h-auto shadow-sm rounded-lg flex items-center justify-center gap-2 transition-colors ${
              letter.is_deleted ? 'bg-[#d3c9c1] text-[#f4efe8] cursor-not-allowed' : 'bg-[#879977] hover:bg-[#738563] text-white'
            }`}
          >
            <span>✉</span> {letter.is_deleted ? '답장 불가 / 返信不可' : '답장 쓰기 / 返事を書く'}
          </Button>
        </div>

      </div>
    </main>
  );
}