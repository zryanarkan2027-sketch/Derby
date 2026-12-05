import React, { useState, useEffect } from 'react';

interface MatchEvent {
  id: string;
  sport: string;
  sportKu: string;
  leagueKu: string;
  titleKu: string;
  time: string;
}

export default function MatchesSchedule() {
  const [matches, setMatches] = useState<MatchEvent[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedDay, setSelectedDay] = useState<'today' | 'tomorrow'>('today');
  const [selectedSport, setSelectedSport] = useState<string>('All');

  const sportsList = [
    { id: 'All', label: 'هەمووی' },
    { id: 'Tennis', label: 'تێنس' },
    { id: 'Basketball', label: 'باسکە' },
    { id: 'Golf', label: 'گۆڵف' },
    { id: 'Motorsport', label: 'ماتۆڕسکیلسواری' },
  ];

  const domain = ['https://', 'site.api.', 'espn.com', '/apis/site/v2/sports/'].join('');

  const endpoints = [
    { sport: 'Tennis', sportKu: 'تێنس', leagueKu: 'تێنسی پیاوان (ATP)', path: 'tennis/atp/scoreboard' },
    { sport: 'Tennis', sportKu: 'تێنس', leagueKu: 'تێنسی خانمان (WTA)', path: 'tennis/wta/scoreboard' },
    { sport: 'Basketball', sportKu: 'باسکە', leagueKu: 'خولی باسکەی ئەمریکی (NBA)', path: 'basketball/nba/scoreboard' },
    { sport: 'Golf', sportKu: 'گۆڵف', leagueKu: 'پاڵەوانێتی گۆڵف (PGA)', path: 'golf/pga/scoreboard' },
    { sport: 'Motorsport', sportKu: 'ماتۆڕسکیلسواری', leagueKu: 'فۆرمولا ١ (Formula 1)', path: 'racing/f1/scoreboard' },
  ];

  const getTargetDateFormatted = (dayType: 'today' | 'tomorrow'): string => {
    const date = new Date();
    if (dayType === 'tomorrow') {
      date.setDate(date.getDate() + 1);
    }
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
  };

  const formatToBaghdadTime = (isoDateString: string): string => {
    try {
      const date = new Date(isoDateString);
      return date.toLocaleTimeString('en-US', {
        timeZone: 'Asia/Baghdad',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return 'کات دیاری نەکراوە';
    }
  };

  // وەرگێڕانی خۆکاری ناوی یاری و پاڵەوانێتییەکان بۆ کوردی
  const translateToKurdish = async (text: string): Promise<string> => {
    try {
      const cleanedText = text.replace(' at ', ' بەرامبەر ').replace(' vs ', ' بەرامبەر ');
      const gBase = ['https://', 'translate.', 'googleapis.com', '/translate_a/single'].join('');
      const url = `${gBase}?client=gtx&sl=en&tl=ckb&dt=t&q=${encodeURIComponent(cleanedText)}`;
      const res = await fetch(url);
      const data = await res.json();
      if (data && data[0]) {
        return data[0].map((item: any) => item[0]).join('');
      }
      return cleanedText;
    } catch {
      return text;
    }
  };

  useEffect(() => {
    const fetchAllSports = async () => {
      setLoading(true);
      const dateParam = getTargetDateFormatted(selectedDay);
      const allEvents: MatchEvent[] = [];

      await Promise.all(
        endpoints.map(async (item) => {
          try {
            const res = await fetch(`${domain}${item.path}?dates=${dateParam}`);
            const data = await res.json();
            if (data.events && Array.isArray(data.events)) {
              for (const ev of data.events) {
                const rawTitle = ev.name || ev.shortName || '';
                const translatedTitle = await translateToKurdish(rawTitle);
                allEvents.push({
                  id: `${item.leagueKu}-${ev.id}`,
                  sport: item.sport,
                  sportKu: item.sportKu,
                  leagueKu: item.leagueKu,
                  titleKu: translatedTitle,
                  time: formatToBaghdadTime(ev.date),
                });
              }
            }
          } catch (err) {
            console.error(`Failed fetching ${item.leagueKu}`, err);
          }
        })
      );

      setMatches(allEvents);
      setLoading(false);
    };

    fetchAllSports();
  }, [selectedDay]);

  const filteredMatches =
    selectedSport === 'All'
      ? matches
      : matches.filter((m) => m.sport === selectedSport);

  return (
    <div className="mt-8 bg-[#111827] border border-gray-800 rounded-xl p-6 text-white" dir="rtl">
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-white">خشتەی یارییەکان</h2>
          <p className="text-xs text-gray-400 mt-1">
            کاتی یارییەکان بە کاتی هەولێر / بەغدا نیشان دراوە
          </p>
        </div>

        <div className="flex bg-[#0b0f19] p-1 rounded-lg border border-gray-800">
          <button
            type="button"
            onClick={() => setSelectedDay('today')}
            className={`px-4 py-1.5 rounded-md text-sm font-semibold transition ${
              selectedDay === 'today'
                ? 'bg-[#a3e635] text-black'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            ئەمڕۆ
          </button>
          <button
            type="button"
            onClick={() => setSelectedDay('tomorrow')}
            className={`px-4 py-1.5 rounded-md text-sm font-semibold transition ${
              selectedDay === 'tomorrow'
                ? 'bg-[#a3e635] text-black'
                : 'text-gray-400 hover:text-white'
            }`}
          >
            سبەینێ
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        {sportsList.map((sport) => (
          <button
            type="button"
            key={sport.id}
            onClick={() => setSelectedSport(sport.id)}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
              selectedSport === sport.id
                ? 'bg-[#a3e635]/20 border-[#a3e635] text-[#a3e635]'
                : 'bg-[#0b0f19] border-gray-800 text-gray-400 hover:border-gray-600'
            }`}
          >
            {sport.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="text-center py-8 text-gray-400 text-sm">
          چاوەڕوان بە، یارییەکان دەهێنرێن و وەردەگێڕدرێن...
        </div>
      ) : filteredMatches.length === 0 ? (
        <div className="text-center py-8 text-gray-500 text-sm">
          هیچ یارییەک بۆ ئەم بەشە نەدۆزرایەوە.
        </div>
      ) : (
        <div className="space-y-3 max-h-[500px] overflow-y-auto pl-1">
          {filteredMatches.map((match) => (
            <div
              key={match.id}
              className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-[#0b0f19] border border-gray-800/80 rounded-lg p-3.5 hover:border-gray-700 transition gap-2"
            >
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-gray-800 text-[#a3e635]">
                    {match.sportKu}
                  </span>
                  <span className="text-xs text-gray-400">{match.leagueKu}</span>
                </div>
                <h3 className="text-sm font-semibold text-gray-100">
                  {match.titleKu}
                </h3>
              </div>

              <div className="text-xs font-mono bg-[#111827] border border-gray-800 px-3 py-1.5 rounded text-[#a3e635]" dir="ltr">
                {match.time}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
