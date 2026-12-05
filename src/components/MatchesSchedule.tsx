import React, { useState, useEffect } from 'react';

interface MatchEvent {
  idEvent: string;
  strSport: string;
  strLeague: string;
  strEvent: string;
  strTime: string;
}

export default function MatchesSchedule() {
  const [matches, setMatches] = useState<MatchEvent[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedDay, setSelectedDay] = useState<'today' | 'tomorrow'>('today');
  const [selectedSport, setSelectedSport] = useState<string>('All');

  const sportsList = [
    { id: 'All', label: 'هەمووی' },
    { id: 'Soccer', label: 'تۆپی پێ' },
    { id: 'Tennis', label: 'تێنس' },
    { id: 'Golf', label: 'گۆڵف' },
    { id: 'Basketball', label: 'باسکە' },
    { id: 'Motorsport', label: 'ماتۆڕسکیلسواری' },
    { id: 'Cycling', label: 'پاسکیلسواری' },
  ];

  const getTargetDate = (dayType: 'today' | 'tomorrow'): string => {
    const date = new Date();
    if (dayType === 'tomorrow') {
      date.setDate(date.getDate() + 1);
    }
    return date.toISOString().split('T')[0];
  };

  const formatToBaghdadTime = (utcTime?: string): string => {
    if (!utcTime) return 'کات دیاری نەکراوە';
    const [hours, minutes] = utcTime.split(':');
    if (!hours || !minutes) return utcTime;

    let baghdadHour = (parseInt(hours, 10) + 3) % 24;
    const period = baghdadHour >= 12 ? 'PM' : 'AM';
    baghdadHour = baghdadHour % 12 || 12;
    return `${baghdadHour.toString().padStart(2, '0')}:${minutes} ${period}`;
  };

  useEffect(() => {
    const fetchMatches = async () => {
      setLoading(true);
      const targetDate = getTargetDate(selectedDay);
      const base = 'https://thesportsdb.com';
const path = '/api/v1/json/3/';
const endpoint = 'eventsday.php?d=';
const url = base + path + endpoint + targetDate;

      try {
        const response = await fetch(url);
        const data = await response.json();
        setMatches(data.events || []);
      } catch (error) {
        console.error('Error fetching matches:', error);
        setMatches([]);
      } finally {
        setLoading(false);
      }
    };

    fetchMatches();
  }, [selectedDay]);

  const filteredMatches =
    selectedSport === 'All'
      ? matches
      : matches.filter((m) => m.strSport === selectedSport);

  return (
    <div className="mt-8 bg-[#111827] border border-gray-800 rounded-xl p-6 text-white">
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 mb-6">
        <div>
          <h2 className="text-xl font-bold text-white">خشتەی یارییەکان (Schedule)</h2>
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
          چاوەڕوان بە، یارییەکان دەهێنرێن...
        </div>
      ) : filteredMatches.length === 0 ? (
        <div className="text-center py-8 text-gray-500 text-sm">
          هیچ یارییەک بۆ ئەم بەشە نەدۆزرایەوە.
        </div>
      ) : (
        <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
          {filteredMatches.map((match) => (
            <div
              key={match.idEvent}
              className="flex flex-col sm:flex-row justify-between items-start sm:items-center bg-[#0b0f19] border border-gray-800/80 rounded-lg p-3.5 hover:border-gray-700 transition gap-2"
            >
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-gray-800 text-[#a3e635]">
                    {match.strSport}
                  </span>
                  <span className="text-xs text-gray-400">{match.strLeague}</span>
                </div>
                <h3 className="text-sm font-semibold text-gray-100">
                  {match.strEvent}
                </h3>
              </div>

              <div className="text-xs font-mono bg-[#111827] border border-gray-800 px-3 py-1.5 rounded text-[#a3e635]">
                {formatToBaghdadTime(match.strTime)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

