import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Edit3,
  FileDown,
  MessageSquareText,
  Shuffle,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type { ClassMember, GradeKey, SeatingChart } from '../types';
import { normalizeVietnamese } from '../utils/search';
import { exportSeatingChartsPdf } from '../utils/pdfExport';

interface SeatingChartViewProps {
  charts: SeatingChart[];
  members: ClassMember[];
  searchQuery: string;
  isSignedIn: boolean;
  onSaveChart: (chart: SeatingChart) => Promise<void>;
  onSelectMember: (member: ClassMember) => void;
  onLogin: () => Promise<void>;
  onToast: (title: string, body: string, kind?: 'info' | 'success' | 'error') => void;
}

interface ParsedSeat {
  memberId: string;
  name: string;
  isCustom: boolean;
}

function parseSeatValue(raw?: string): ParsedSeat | null {
  if (!raw || !raw.trim()) return null;
  const idx = raw.indexOf('|');
  if (idx < 0) {
    return { memberId: '', name: raw.trim(), isCustom: true };
  }
  const prefix = raw.slice(0, idx);
  const name = raw.slice(idx + 1).trim();
  if (!name) return null;
  return {
    memberId: prefix === 'custom' ? '' : prefix,
    name,
    isCustom: prefix === 'custom',
  };
}

function encodeSeatValue(memberId: string, name: string): string {
  const cleanName = name.trim().replace(/\|/g, ' ').slice(0, 80);
  if (!cleanName) return '';
  return `${memberId || 'custom'}|${cleanName}`;
}

function getSeatPositionLabel(seatKey: string): string {
  const match = seatKey.match(/^c(\d+)_r(\d+)_s(\d+)$/);
  if (!match) return seatKey;
  const col = Number(match[1]) + 1;
  const row = Number(match[2]) + 1;
  const side = Number(match[3]) === 0 ? 'Trái' : 'Phải';
  return `Tổ ${col} · Bàn ${row} (${side})`;
}

function getPartnerSeatKey(seatKey: string): string | null {
  const match = seatKey.match(/^c(\d+)_r(\d+)_s(\d+)$/);
  if (!match) return null;
  const partnerSide = Number(match[3]) === 0 ? 1 : 0;
  return `c${match[1]}_r${match[2]}_s${partnerSide}`;
}

export const SeatingChartView: React.FC<SeatingChartViewProps> = ({
  charts,
  members,
  searchQuery,
  isSignedIn,
  onSaveChart,
  onSelectMember,
  onLogin,
  onToast,
}) => {
  const [activeGrade, setActiveGrade] = useState<GradeKey>('10');
  const [editMode, setEditMode] = useState(false);
  const [swapSourceKey, setSwapSourceKey] = useState<string | null>(null);
  const [editingSeatKey, setEditingSeatKey] = useState<string | null>(null);
  const [seatMemberId, setSeatMemberId] = useState('');
  const [seatCustomName, setSeatCustomName] = useState('');
  const [seatNoteDraft, setSeatNoteDraft] = useState('');

  const [editingMeta, setEditingMeta] = useState(false);
  const [roomDraft, setRoomDraft] = useState('');
  const [teacherDraft, setTeacherDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [rowsDraft, setRowsDraft] = useState(5);

  const [trackedStudentName, setTrackedStudentName] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [saving, setSaving] = useState(false);

  const sortedCharts = useMemo(
    () => [...charts].sort((a, b) => Number(a.grade) - Number(b.grade)),
    [charts]
  );

  const currentChart = useMemo(
    () => sortedCharts.find((c) => c.grade === activeGrade) || sortedCharts[0],
    [sortedCharts, activeGrade]
  );

  // Collect all unique student names across all 3 years for the 3-Year Journey Tracker
  const allStudentNames = useMemo(() => {
    const set = new Set<string>();
    members.forEach((m) => set.add(m.fullName));
    sortedCharts.forEach((ch) => {
      Object.values(ch.seats).forEach((val) => {
        const parsed = parseSeatValue(val);
        if (parsed) set.add(parsed.name);
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [members, sortedCharts]);

  // 3-Year Seating Journey for the tracked student
  const journeyAcrossYears = useMemo(() => {
    if (!trackedStudentName) return [];
    const targetNorm = normalizeVietnamese(trackedStudentName);
    return sortedCharts.map((ch) => {
      let foundKey: string | null = null;
      for (const [k, raw] of Object.entries(ch.seats)) {
        const p = parseSeatValue(raw);
        if (p && normalizeVietnamese(p.name) === targetNorm) {
          foundKey = k;
          break;
        }
      }
      if (!foundKey) {
        return {
          grade: ch.grade,
          classLabel: ch.classLabel,
          schoolYear: ch.schoolYear,
          position: 'Chưa xếp chỗ',
          deskmate: '',
          note: '',
        };
      }
      const partnerKey = getPartnerSeatKey(foundKey);
      const partner = partnerKey ? parseSeatValue(ch.seats[partnerKey]) : null;
      return {
        grade: ch.grade,
        classLabel: ch.classLabel,
        schoolYear: ch.schoolYear,
        position: getSeatPositionLabel(foundKey),
        deskmate: partner ? partner.name : 'Ngồi một mình',
        note: ch.seatNotes[foundKey] || '',
      };
    });
  }, [trackedStudentName, sortedCharts]);

  if (!currentChart) return null;

  const totalCapacity = 4 * currentChart.rows * 2;
  const occupiedCount = Object.values(currentChart.seats).filter((v) => Boolean(parseSeatValue(v))).length;
  const normalizedSearch = normalizeVietnamese(searchQuery);
  const normalizedTracked = normalizeVietnamese(trackedStudentName);

  const openSeatEditor = (seatKey: string) => {
    const parsed = parseSeatValue(currentChart.seats[seatKey]);
    setEditingSeatKey(seatKey);
    if (parsed && !parsed.isCustom) {
      setSeatMemberId(parsed.memberId);
      setSeatCustomName('');
    } else if (parsed) {
      setSeatMemberId('');
      setSeatCustomName(parsed.name);
    } else {
      setSeatMemberId('');
      setSeatCustomName('');
    }
    setSeatNoteDraft(currentChart.seatNotes[seatKey] || '');
  };

  const handleSeatClick = async (seatKey: string) => {
    if (editMode) {
      if (swapSourceKey) {
        if (swapSourceKey === seatKey) {
          setSwapSourceKey(null);
          return;
        }
        const nextSeats = { ...currentChart.seats };
        const nextNotes = { ...currentChart.seatNotes };
        const tempSeat = nextSeats[swapSourceKey];
        const tempNote = nextNotes[swapSourceKey];

        if (nextSeats[seatKey]) nextSeats[swapSourceKey] = nextSeats[seatKey];
        else delete nextSeats[swapSourceKey];

        if (tempSeat) nextSeats[seatKey] = tempSeat;
        else delete nextSeats[seatKey];

        if (nextNotes[seatKey]) nextNotes[swapSourceKey] = nextNotes[seatKey];
        else delete nextNotes[swapSourceKey];

        if (tempNote) nextNotes[seatKey] = tempNote;
        else delete nextNotes[seatKey];

        setSwapSourceKey(null);
        setSaving(true);
        try {
          await onSaveChart({ ...currentChart, seats: nextSeats, seatNotes: nextNotes });
          onToast('Đã đổi chỗ thành công', 'Sơ đồ chỗ ngồi mới đã được đồng bộ thời gian thực.', 'success');
        } finally {
          setSaving(false);
        }
        return;
      }

      openSeatEditor(seatKey);
      return;
    }

    // View mode: if seat links to a ClassMember, open their profile monograph; otherwise highlight them in 3-year journey
    const parsed = parseSeatValue(currentChart.seats[seatKey]);
    if (!parsed) return;
    if (parsed.memberId) {
      const matched = members.find((m) => m.id === parsed.memberId);
      if (matched) {
        onSelectMember(matched);
        return;
      }
    }
    setTrackedStudentName(parsed.name);
  };

  const handleSaveSeat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSeatKey) return;
    const nextSeats = { ...currentChart.seats };
    const nextNotes = { ...currentChart.seatNotes };

    const chosenMember = members.find((m) => m.id === seatMemberId);
    const encoded = chosenMember
      ? encodeSeatValue(chosenMember.id, chosenMember.fullName)
      : seatCustomName.trim()
        ? encodeSeatValue('custom', seatCustomName.trim())
        : '';

    if (encoded) {
      nextSeats[editingSeatKey] = encoded;
    } else {
      delete nextSeats[editingSeatKey];
    }

    if (seatNoteDraft.trim()) {
      nextNotes[editingSeatKey] = seatNoteDraft.trim().slice(0, 140);
    } else {
      delete nextNotes[editingSeatKey];
    }

    setSaving(true);
    try {
      await onSaveChart({ ...currentChart, seats: nextSeats, seatNotes: nextNotes });
      setEditingSeatKey(null);
    } finally {
      setSaving(false);
    }
  };

  const handleClearSeat = async () => {
    if (!editingSeatKey) return;
    const nextSeats = { ...currentChart.seats };
    const nextNotes = { ...currentChart.seatNotes };
    delete nextSeats[editingSeatKey];
    delete nextNotes[editingSeatKey];
    setSaving(true);
    try {
      await onSaveChart({ ...currentChart, seats: nextSeats, seatNotes: nextNotes });
      setEditingSeatKey(null);
    } finally {
      setSaving(false);
    }
  };

  const handleCopyPreviousYear = async () => {
    const prevGrade: GradeKey = activeGrade === '12' ? '11' : '10';
    const prevChart = sortedCharts.find((c) => c.grade === prevGrade);
    if (!prevChart) return;
    setSaving(true);
    try {
      await onSaveChart({
        ...currentChart,
        rows: prevChart.rows,
        seats: { ...prevChart.seats },
      });
      onToast(
        `Đã sao chép từ ${prevChart.classLabel}`,
        `Bạn có thể tiếp tục hoán đổi chỗ cho ${currentChart.classLabel}.`,
        'success'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleShuffleSeats = async () => {
    const occupiedKeys = Object.keys(currentChart.seats).filter((k) => Boolean(parseSeatValue(currentChart.seats[k])));
    if (occupiedKeys.length < 2) return;
    const values = occupiedKeys.map((k) => currentChart.seats[k]);
    for (let i = values.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [values[i], values[j]] = [values[j], values[i]];
    }
    const nextSeats: Record<string, string> = {};
    occupiedKeys.forEach((k, idx) => {
      nextSeats[k] = values[idx];
    });
    setSaving(true);
    try {
      await onSaveChart({ ...currentChart, seats: nextSeats });
      onToast('Đã xáo trộn chỗ ngồi', `Sơ đồ mới của ${currentChart.classLabel} đã được lưu.`, 'success');
    } finally {
      setSaving(false);
    }
  };

  const openMetaEditor = () => {
    setRoomDraft(currentChart.roomName);
    setTeacherDraft(currentChart.homeroomTeacher);
    setNoteDraft(currentChart.semesterNote);
    setRowsDraft(currentChart.rows);
    setEditingMeta(true);
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveChart({
        ...currentChart,
        roomName: roomDraft.trim().slice(0, 80),
        homeroomTeacher: teacherDraft.trim().slice(0, 80),
        semesterNote: noteDraft.trim().slice(0, 240),
        rows: Math.min(6, Math.max(3, rowsDraft)),
      });
      setEditingMeta(false);
      onToast('Đã cập nhật thông tin phòng học', `${currentChart.classLabel} đã đồng bộ thay đổi.`, 'success');
    } finally {
      setSaving(false);
    }
  };

  const handleExportPdf = async () => {
    setPdfBusy(true);
    try {
      await exportSeatingChartsPdf(sortedCharts);
      onToast('Đã xuất PDF sơ đồ 3 năm', 'Tệp sơ đồ lớp 10A2 – 11A2 – 12A2 đã tải xuống.', 'success');
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <section className="space-y-8">
      {/* Header & 3-Year Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Hành trình 3 năm cấp ba · Đồng bộ thời gian thực
          </p>
          <h2 className="text-3xl md:text-4xl font-semibold text-zinc-900 dark:text-zinc-100 mt-1.5">
            Sơ đồ chỗ ngồi 3 năm học
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* 3-Year Segmented Control */}
          <div className="inline-flex p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
            {sortedCharts.map((ch) => {
              const active = ch.grade === currentChart.grade;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    setActiveGrade(ch.grade);
                    setSwapSourceKey(null);
                  }}
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-sm'
                      : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                >
                  {ch.classLabel} ({ch.schoolYear.split('–')[0].trim()})
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={pdfBusy}
            onClick={() => void handleExportPdf()}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <FileDown className="w-3.5 h-3.5" />
            {pdfBusy ? 'Đang xuất PDF...' : 'Xuất PDF 3 năm'}
          </button>

          <button
            type="button"
            onClick={() => {
              if (!isSignedIn && !editMode) {
                void onLogin();
                return;
              }
              setEditMode((v) => !v);
              setSwapSourceKey(null);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              editMode
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                : 'accent-btn'
            }`}
          >
            {editMode ? <Check className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
            {editMode ? 'Hoàn tất sắp xếp' : 'Sắp xếp chỗ ngồi'}
          </button>
        </div>
      </div>

      {/* Year Metadata Bar + Edit Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 py-4 px-5 rounded-2xl border border-zinc-200 dark:border-zinc-800 surface-card">
        <div className="space-y-1">
          <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
            Niên khóa {currentChart.schoolYear} · {currentChart.roomName || 'Phòng học chính'} · GVCN: {currentChart.homeroomTeacher || 'Chưa cập nhật'} · {occupiedCount}/{totalCapacity} chỗ
          </p>
          <p className="text-sm text-zinc-700 dark:text-zinc-300">
            {currentChart.semesterNote || 'Nhấn vào từng chỗ ngồi để xem hồ sơ thành viên hoặc theo dõi hành trình 3 năm.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 3-Year Student Journey Selector */}
          <select
            aria-label="Theo dõi hành trình chỗ ngồi 3 năm của học sinh"
            value={trackedStudentName}
            onChange={(e) => setTrackedStudentName(e.target.value)}
            className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-800 dark:text-zinc-200 max-w-[230px]"
          >
            <option value="">Xem hành trình 3 năm của bạn...</option>
            {allStudentNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          {editMode && (
            <>
              <button
                type="button"
                onClick={openMetaEditor}
                className="px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
              >
                Sửa phòng & GVCN
              </button>
              {activeGrade !== '10' && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleCopyPreviousYear()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Chép từ năm trước
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleShuffleSeats()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 whitespace-nowrap"
              >
                <Shuffle className="w-3.5 h-3.5" />
                Xáo chỗ
              </button>
            </>
          )}
        </div>
      </div>

      {/* 3-Year Deskmate & Seat Journey Summary */}
      {trackedStudentName && (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 surface-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Hành trình chỗ ngồi & bạn cùng bàn 3 năm</p>
              <h3 className="font-editorial text-xl font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
                {trackedStudentName}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setTrackedStudentName('')}
              className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              Đóng theo dõi
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {journeyAcrossYears.map((step) => (
              <button
                key={step.grade}
                type="button"
                onClick={() => setActiveGrade(step.grade)}
                className={`text-left p-4 rounded-xl border transition-colors ${
                  step.grade === currentChart.grade
                    ? 'border-zinc-900 dark:border-zinc-100 surface-muted'
                    : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900/50'
                }`}
              >
                <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {step.classLabel} · {step.schoolYear}
                </p>
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mt-1">
                  {step.position}
                </p>
                {step.deskmate && (
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                    Bạn cùng bàn: <strong className="text-zinc-900 dark:text-zinc-100">{step.deskmate}</strong>
                  </p>
                )}
                {step.note && (
                  <p className="text-xs italic text-zinc-500 dark:text-zinc-400 mt-1.5 line-clamp-2">
                    “{step.note}”
                  </p>
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Swap Banner */}
      {editMode && swapSourceKey && (
        <div className="flex items-center justify-between gap-4 px-4 py-3 rounded-xl accent-soft-bg border border-zinc-200 dark:border-zinc-800 text-xs">
          <span className="font-medium text-zinc-900 dark:text-zinc-100">
            Đang chọn đổi chỗ từ <strong>{getSeatPositionLabel(swapSourceKey)}</strong> — Nhấn vào bất kỳ chỗ ngồi nào khác để hoán đổi.
          </span>
          <button
            type="button"
            onClick={() => setSwapSourceKey(null)}
            className="font-semibold accent-text whitespace-nowrap"
          >
            Hủy đổi chỗ
          </button>
        </div>
      )}

      {/* CLASSROOM FLOORPLAN */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 surface-card p-5 md:p-7 space-y-7">
        {/* Front of Classroom: Door | Chalkboard & Teacher Desk | Windows */}
        <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-4 pb-5 border-b border-zinc-200 dark:border-zinc-800">
          <div className="md:col-span-3 text-xs font-medium text-zinc-500 dark:text-zinc-400">
            ← Cửa ra vào · Bàn giáo viên
          </div>
          <div className="md:col-span-6">
            <div className="rounded-xl bg-emerald-950 dark:bg-emerald-950/90 border border-emerald-800/70 px-5 py-3 text-center">
              <p className="text-xs font-medium text-emerald-200/90">
                Bảng xanh · Bục giảng {currentChart.classLabel}
              </p>
              <p className="font-editorial text-sm text-emerald-50 mt-0.5">
                {currentChart.roomName} · {currentChart.homeroomTeacher}
              </p>
            </div>
          </div>
          <div className="md:col-span-3 md:text-right text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Cửa sổ hành lang →
          </div>
        </div>

        {/* 4 Tổ (Groups) x Rows of Twin Desks */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
          {[0, 1, 2, 3].map((colIdx) => (
            <div key={colIdx} className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Tổ {colIdx + 1}
                </h3>
                <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {currentChart.rows} bàn đôi
                </span>
              </div>

              <div className="space-y-2.5">
                {Array.from({ length: currentChart.rows }).map((_, rowIdx) => (
                  <div
                    key={rowIdx}
                    className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-2 surface-muted/60"
                  >
                    <div className="flex items-center justify-between px-1.5 pb-1.5 text-[11px] text-zinc-400 dark:text-zinc-500 font-mono tabular-nums">
                      <span>Bàn {rowIdx + 1}</span>
                      <span>Trái / Phải</span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[0, 1].map((sideIdx) => {
                        const seatKey = `c${colIdx}_r${rowIdx}_s${sideIdx}`;
                        const parsed = parseSeatValue(currentChart.seats[seatKey]);
                        const note = currentChart.seatNotes[seatKey];
                        const isSwapSource = swapSourceKey === seatKey;

                        const matchesHighlight =
                          Boolean(parsed) &&
                          ((normalizedSearch.length > 0 &&
                            normalizeVietnamese(parsed!.name).includes(normalizedSearch)) ||
                            (normalizedTracked.length > 0 &&
                              normalizeVietnamese(parsed!.name) === normalizedTracked));

                        const linkedMember = parsed?.memberId
                          ? members.find((m) => m.id === parsed.memberId)
                          : undefined;

                        return (
                          <button
                            key={seatKey}
                            type="button"
                            onClick={() => void handleSeatClick(seatKey)}
                            title={
                              parsed
                                ? `${parsed.name}${note ? ` — ${note}` : ''}`
                                : editMode
                                  ? 'Nhấn để xếp thành viên vào chỗ này'
                                  : 'Chỗ trống'
                            }
                            className={`relative min-h-[62px] rounded-lg border px-2.5 py-2 text-left transition-all flex flex-col justify-between ${
                              isSwapSource
                                ? 'border-zinc-900 dark:border-zinc-100 ring-2 ring-zinc-900/30 dark:ring-zinc-100/30 accent-soft-bg'
                                : matchesHighlight
                                  ? 'border-zinc-900 dark:border-zinc-100 accent-soft-bg shadow-sm'
                                  : parsed
                                    ? 'border-zinc-200 dark:border-zinc-700/80 surface-card hover:border-zinc-400 dark:hover:border-zinc-500'
                                    : 'border-dashed border-zinc-300 dark:border-zinc-800 text-zinc-400 hover:border-zinc-400 dark:hover:border-zinc-600'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 w-full">
                              <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500 tabular-nums">
                                {linkedMember ? `#${linkedMember.rollNumber}` : sideIdx === 0 ? 'T' : 'P'}
                              </span>
                              <div className="flex items-center gap-1">
                                {note && (
                                  <MessageSquareText
                                    className="w-3 h-3 accent-text shrink-0"
                                    aria-label="Có ghi chú kỷ niệm"
                                  />
                                )}
                                {linkedMember && (
                                  <UserCheck
                                    className="w-3 h-3 text-zinc-400 shrink-0"
                                    aria-label="Có hồ sơ kỷ yếu"
                                  />
                                )}
                              </div>
                            </div>

                            {parsed ? (
                              <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 leading-tight line-clamp-2 mt-1">
                                {parsed.name}
                              </span>
                            ) : (
                              <span className="text-[11px] text-zinc-400 dark:text-zinc-600 mt-1">
                                {editMode ? '+ Xếp chỗ' : 'Trống'}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer legend */}
        <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-500 dark:text-zinc-400">
          <span>
            Nhấn vào thành viên có hồ sơ để mở trang lưu bút · Nhấn vào bạn bất kỳ để xem hành trình bạn cùng bàn 3 năm.
          </span>
          <span className="tabular-nums">
            Cập nhật bởi {currentChart.updatedByName}
          </span>
        </div>
      </div>

      {/* Seat Editor Modal */}
      {editingSeatKey && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          onClick={() => setEditingSeatKey(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 surface-card p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  {currentChart.classLabel} · {getSeatPositionLabel(editingSeatKey)}
                </p>
                <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
                  Chỉnh sửa chỗ ngồi
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingSeatKey(null)}
                aria-label="Đóng"
                className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSeat} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Chọn từ danh bạ hồ sơ 10A2
                </label>
                <select
                  value={seatMemberId}
                  onChange={(e) => {
                    setSeatMemberId(e.target.value);
                    if (e.target.value) setSeatCustomName('');
                  }}
                  className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2.5 text-sm"
                >
                  <option value="">— Không chọn / Nhập tên bên dưới —</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      #{m.rollNumber} — {m.fullName} ({m.nickname})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Hoặc nhập tên thành viên trực tiếp
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={seatCustomName}
                  onChange={(e) => {
                    setSeatCustomName(e.target.value);
                    if (e.target.value) setSeatMemberId('');
                  }}
                  placeholder="Ví dụ: Nguyễn Tuấn Kiệt"
                  className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Ghi chú kỷ niệm chỗ ngồi (tùy chọn)
                </label>
                <input
                  type="text"
                  maxLength={140}
                  value={seatNoteDraft}
                  onChange={(e) => setSeatNoteDraft(e.target.value)}
                  placeholder="VD: Góc cửa sổ ngắm phượng đỏ mỗi chiều..."
                  className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-zinc-200 dark:border-zinc-800">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setSwapSourceKey(editingSeatKey);
                      setEditingSeatKey(null);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium accent-text hover:underline"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    Đổi chỗ
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleClearSeat()}
                    className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Để trống
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingSeatKey(null)}
                    className="px-3.5 py-2 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="accent-btn px-4 py-2 rounded-lg text-xs font-semibold disabled:opacity-50"
                  >
                    Lưu chỗ ngồi
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Room & Homeroom Teacher Metadata Modal */}
      {editingMeta && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4"
          onClick={() => setEditingMeta(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 surface-card p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-4 border-b border-zinc-200 dark:border-zinc-800">
              <h3 className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                Thông tin phòng học {currentChart.classLabel}
              </h3>
              <button
                type="button"
                onClick={() => setEditingMeta(false)}
                aria-label="Đóng"
                className="p-2 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveMeta} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Phòng học & Dãy nhà
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={roomDraft}
                  onChange={(e) => setRoomDraft(e.target.value)}
                  className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Giáo viên chủ nhiệm (GVCN)
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={teacherDraft}
                  onChange={(e) => setTeacherDraft(e.target.value)}
                  className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Số hàng bàn mỗi tổ (3 – 6 bàn)
                </label>
                <select
                  value={rowsDraft}
                  onChange={(e) => setRowsDraft(Number(e.target.value))}
                  className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2 text-sm"
                >
                  {[3, 4, 5, 6].map((r) => (
                    <option key={r} value={r}>
                      {r} bàn / tổ ({r * 8} chỗ ngồi)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1.5">
                  Ghi chú học kỳ / kỷ niệm năm học
                </label>
                <textarea
                  rows={2}
                  maxLength={240}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3.5 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setEditingMeta(false)}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="accent-btn px-4 py-2 rounded-lg text-xs font-semibold disabled:opacity-50"
                >
                  Lưu thay đổi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
