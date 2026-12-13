import { jsPDF } from 'jspdf';
import type { ClassMember, GuestbookNote, MemberAlbum, MemoryPost, SeatingChart } from '../types';
import { YEARBOOK_IMAGES } from '../data/seedData';
import { formatVietnameseDate } from './search';

const PAGE_W = 1240;
const PAGE_H = 1754;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius = 12
) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();

  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let drawW = w;
  let drawH = h;
  let offsetX = x;
  let offsetY = y;

  if (imgRatio > boxRatio) {
    drawW = h * imgRatio;
    offsetX = x - (drawW - w) / 2;
  } else {
    drawH = w / imgRatio;
    offsetY = y - (drawH - h) / 2;
  }
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
  ctx.restore();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 6
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    } else {
      current = test;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function createPageCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#FAFAF9';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  return { canvas, ctx };
}

function drawPageFooter(ctx: CanvasRenderingContext2D, pageNum: number, label: string) {
  ctx.strokeStyle = '#E4E4E7';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(84, PAGE_H - 96);
  ctx.lineTo(PAGE_W - 84, PAGE_H - 96);
  ctx.stroke();

  ctx.fillStyle = '#71717A';
  ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(label, 84, PAGE_H - 54);
  const pageText = `Trang ${String(pageNum).padStart(2, '0')}`;
  const tw = ctx.measureText(pageText).width;
  ctx.fillText(pageText, PAGE_W - 84 - tw, PAGE_H - 54);
}

export async function exportFullYearbookPdf(
  members: ClassMember[],
  albums: MemberAlbum[],
  posts: MemoryPost[]
): Promise<void> {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let pageCount = 0;

  const pushCanvas = (canvas: HTMLCanvasElement) => {
    if (pageCount > 0) pdf.addPage();
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 210, 297);
    pageCount += 1;
  };

  // --- PAGE 1: EDITORIAL COVER ---
  {
    const { canvas, ctx } = createPageCanvas();
    ctx.fillStyle = '#18181B';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);

    const hero = await loadImage(YEARBOOK_IMAGES.hero);
    if (hero) {
      drawCoverImage(ctx, hero, 84, 390, PAGE_W - 168, 760, 18);
    }

    ctx.fillStyle = '#E11D48';
    ctx.fillRect(84, 118, 96, 6);

    ctx.fillStyle = '#A1A1AA';
    ctx.font = '500 24px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('NIÊN KHÓA 2025 – 2026  ·  BẢN LƯU TRỮ NGOẠI TUYẾN', 84, 174);

    ctx.fillStyle = '#FAFAF9';
    ctx.font = '700 84px "Playfair Display", Georgia, serif';
    ctx.fillText('Kỷ Yếu Lớp 10A2', 84, 286);

    ctx.fillStyle = '#D4D4D8';
    ctx.font = '400 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Lưu bút thanh xuân, những chuyến đi và từng khung hình đáng nhớ.', 84, 344);

    // Summary row
    const stats = [
      { label: 'Thành viên', value: `${members.length} bạn` },
      { label: 'Album riêng', value: `${albums.length} tập` },
      { label: 'Khoảnh khắc', value: `${posts.length} bài` },
      { label: 'Ngày xuất', value: formatVietnameseDate(Date.now()) },
    ];
    stats.forEach((stat, idx) => {
      const sx = 84 + idx * 276;
      ctx.fillStyle = '#A1A1AA';
      ctx.font = '500 21px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(stat.label, sx, 1270);
      ctx.fillStyle = '#FAFAF9';
      ctx.font = '700 34px "Playfair Display", Georgia, serif';
      ctx.fillText(stat.value, sx, 1320);
    });

    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.moveTo(84, 1520);
    ctx.lineTo(PAGE_W - 84, 1520);
    ctx.stroke();

    ctx.fillStyle = '#A1A1AA';
    ctx.font = '400 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Tập thể lớp 10A2 · Lưu trữ nguyên vẹn cho tương lai', 84, 1580);
    pushCanvas(canvas);
  }

  // --- PAGE 2: CLASS ROSTER ---
  {
    const { canvas, ctx } = createPageCanvas();
    ctx.fillStyle = '#BE123C';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('01. DANH BẠ THÀNH VIÊN', 84, 126);

    ctx.fillStyle = '#18181B';
    ctx.font = '700 56px "Playfair Display", Georgia, serif';
    ctx.fillText('Gương mặt lớp 10A2', 84, 200);

    let y = 278;
    for (const member of members.slice(0, 10)) {
      ctx.strokeStyle = '#E4E4E7';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(84, y);
      ctx.lineTo(PAGE_W - 84, y);
      ctx.stroke();

      ctx.fillStyle = '#71717A';
      ctx.font = '600 24px "JetBrains Mono", monospace';
      ctx.fillText(`#${member.rollNumber}`, 84, y + 48);

      ctx.fillStyle = '#18181B';
      ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(member.fullName, 174, y + 48);

      ctx.fillStyle = '#52525B';
      ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${member.nickname} · ${member.roleTitle}`, 174, y + 84);

      ctx.fillStyle = '#3F3F46';
      ctx.font = 'italic 22px "Playfair Display", Georgia, serif';
      const quoteLines = wrapLines(ctx, `“${member.quote || member.bio}”`, 520, 2);
      quoteLines.forEach((line, lIdx) => {
        ctx.fillText(line, 640, y + 46 + lIdx * 32);
      });

      y += 126;
      if (y > PAGE_H - 170) break;
    }

    drawPageFooter(ctx, 2, 'Kỷ Yếu Lớp 10A2 — Danh bạ thành viên');
    pushCanvas(canvas);
  }

  // --- GALLERY MONOGRAPH PAGES (2 posts per page) ---
  const approvedPosts = posts.filter((p) => p.status === 'approved').slice(0, 12);
  for (let i = 0; i < approvedPosts.length; i += 2) {
    const { canvas, ctx } = createPageCanvas();
    const pagePosts = approvedPosts.slice(i, i + 2);

    ctx.fillStyle = '#BE123C';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('02. THƯ VIỆN KHOẢNH KHẮC', 84, 114);

    for (let j = 0; j < pagePosts.length; j++) {
      const post = pagePosts[j];
      const topY = j === 0 ? 160 : 900;
      const img = await loadImage(post.mediaType === 'image' ? post.mediaUrl : post.posterUrl);
      if (img) {
        drawCoverImage(ctx, img, 84, topY, PAGE_W - 168, 430, 14);
      } else {
        ctx.fillStyle = '#E4E4E7';
        ctx.fillRect(84, topY, PAGE_W - 168, 430);
      }

      ctx.fillStyle = '#71717A';
      ctx.font = '500 21px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        `${post.category}  ·  ${post.eventDate || formatVietnameseDate(post.createdAtMs)}  ·  ${post.location || 'Lớp 10A2'}`,
        84,
        topY + 474
      );

      ctx.fillStyle = '#18181B';
      ctx.font = '700 34px "Playfair Display", Georgia, serif';
      ctx.fillText(post.title.slice(0, 62), 84, topY + 524);

      ctx.fillStyle = '#3F3F46';
      ctx.font = '400 23px "Plus Jakarta Sans", sans-serif';
      const lines = wrapLines(ctx, post.caption, PAGE_W - 168, 3);
      lines.forEach((line, idx) => {
        ctx.fillText(line, 84, topY + 566 + idx * 34);
      });

      ctx.fillStyle = '#71717A';
      ctx.font = '500 20px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        `Đăng bởi ${post.authorName} · Album: ${post.memberName || 'Chung lớp 10A2'} · ${post.likesCount} yêu thích`,
        84,
        topY + 676
      );
    }

    drawPageFooter(ctx, pageCount + 1, 'Kỷ Yếu Lớp 10A2 — Khoảnh khắc đáng nhớ');
    pushCanvas(canvas);
  }

  pdf.save(`Ky-Yeu-Lop-10A2-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export async function exportMemberAlbumPdf(
  member: ClassMember,
  albums: MemberAlbum[],
  posts: MemoryPost[],
  notes: GuestbookNote[]
): Promise<void> {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let pageCount = 0;

  const pushCanvas = (canvas: HTMLCanvasElement) => {
    if (pageCount > 0) pdf.addPage();
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 210, 297);
    pageCount += 1;
  };

  // --- MEMBER PROFILE & GUESTBOOK PAGE ---
  {
    const { canvas, ctx } = createPageCanvas();
    ctx.fillStyle = '#BE123C';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`HỒ SƠ KỶ YẾU LỚP 10A2  ·  SỐ THỨ TỰ #${member.rollNumber}`, 84, 120);

    const avatar = await loadImage(member.avatarUrl);
    if (avatar) {
      drawCoverImage(ctx, avatar, 84, 168, 360, 440, 16);
    }

    ctx.fillStyle = '#18181B';
    ctx.font = '700 60px "Playfair Display", Georgia, serif';
    ctx.fillText(member.fullName, 488, 240);

    ctx.fillStyle = '#52525B';
    ctx.font = '600 26px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${member.nickname}  ·  ${member.roleTitle}  ·  Sinh nhật ${member.birthDayLabel}`, 488, 294);

    ctx.fillStyle = '#3F3F46';
    ctx.font = '400 25px "Plus Jakarta Sans", sans-serif';
    const bioLines = wrapLines(ctx, member.bio || 'Thành viên tích cực của tập thể 10A2.', 660, 5);
    bioLines.forEach((line, idx) => {
      ctx.fillText(line, 488, 362 + idx * 38);
    });

    ctx.fillStyle = '#18181B';
    ctx.font = 'italic 26px "Playfair Display", Georgia, serif';
    const quoteLines = wrapLines(ctx, `“${member.quote || 'Mãi nhớ thanh xuân 10A2.'}”`, 660, 3);
    quoteLines.forEach((line, idx) => {
      ctx.fillText(line, 488, 540 + idx * 38);
    });

    // Albums list
    ctx.strokeStyle = '#E4E4E7';
    ctx.beginPath();
    ctx.moveTo(84, 668);
    ctx.lineTo(PAGE_W - 84, 668);
    ctx.stroke();

    ctx.fillStyle = '#18181B';
    ctx.font = '700 34px "Playfair Display", Georgia, serif';
    ctx.fillText(`Album riêng (${albums.length})`, 84, 730);

    let y = 782;
    if (albums.length === 0) {
      ctx.fillStyle = '#71717A';
      ctx.font = '400 24px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('Chưa có album riêng nào được tạo cho thành viên này.', 84, y);
      y += 60;
    } else {
      albums.slice(0, 4).forEach((alb) => {
        ctx.fillStyle = '#18181B';
        ctx.font = '600 25px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(`• ${alb.title}`, 84, y);
        ctx.fillStyle = '#52525B';
        ctx.font = '400 22px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(alb.description.slice(0, 96), 112, y + 34);
        y += 86;
      });
    }

    // Guestbook notes
    ctx.fillStyle = '#18181B';
    ctx.font = '700 34px "Playfair Display", Georgia, serif';
    ctx.fillText(`Lưu bút bạn bè gửi tặng (${notes.length})`, 84, Math.max(y + 40, 1140));

    let ny = Math.max(y + 92, 1192);
    notes.slice(0, 4).forEach((note) => {
      if (ny > PAGE_H - 180) return;
      ctx.fillStyle = '#18181B';
      ctx.font = '600 23px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`${note.authorName} · ${formatVietnameseDate(note.createdAtMs)}`, 84, ny);
      ctx.fillStyle = '#3F3F46';
      ctx.font = '400 22px "Plus Jakarta Sans", sans-serif';
      const nLines = wrapLines(ctx, note.message, PAGE_W - 168, 2);
      nLines.forEach((line, lIdx) => {
        ctx.fillText(line, 84, ny + 34 + lIdx * 30);
      });
      ny += 116;
    });

    drawPageFooter(ctx, 1, `Album Kỷ Yếu — ${member.fullName} (Lớp 10A2)`);
    pushCanvas(canvas);
  }

  // --- MEMBER PHOTOS ---
  for (let i = 0; i < posts.slice(0, 8).length; i += 2) {
    const { canvas, ctx } = createPageCanvas();
    const slice = posts.slice(i, i + 2);
    for (let j = 0; j < slice.length; j++) {
      const post = slice[j];
      const topY = j === 0 ? 110 : 880;
      const img = await loadImage(post.mediaType === 'image' ? post.mediaUrl : post.posterUrl);
      if (img) {
        drawCoverImage(ctx, img, 84, topY, PAGE_W - 168, 450, 14);
      }
      ctx.fillStyle = '#18181B';
      ctx.font = '700 34px "Playfair Display", Georgia, serif';
      ctx.fillText(post.title.slice(0, 62), 84, topY + 506);
      ctx.fillStyle = '#3F3F46';
      ctx.font = '400 23px "Plus Jakarta Sans", sans-serif';
      const lines = wrapLines(ctx, post.caption, PAGE_W - 168, 3);
      lines.forEach((line, idx) => ctx.fillText(line, 84, topY + 550 + idx * 34));
    }
    drawPageFooter(ctx, pageCount + 1, `Album Kỷ Yếu — ${member.fullName} (Lớp 10A2)`);
    pushCanvas(canvas);
  }

  const safeSlug = member.fullName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .replace(/[^a-zA-Z0-9]+/g, '-');
  pdf.save(`Album-10A2-${safeSlug}.pdf`);
}

function parseSeatLabel(raw?: string): string {
  if (!raw) return '';
  const idx = raw.indexOf('|');
  return idx >= 0 ? raw.slice(idx + 1) : raw;
}

export async function exportSeatingChartsPdf(charts: SeatingChart[]): Promise<void> {
  const LAND_W = 1754;
  const LAND_H = 1240;
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const sorted = [...charts].sort((a, b) => Number(a.grade) - Number(b.grade));

  sorted.forEach((chart, idx) => {
    if (idx > 0) pdf.addPage();
    const canvas = document.createElement('canvas');
    canvas.width = LAND_W;
    canvas.height = LAND_H;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#FAFAF9';
    ctx.fillRect(0, 0, LAND_W, LAND_H);

    // Header
    ctx.fillStyle = '#BE123C';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`SƠ ĐỒ LỚP 3 NĂM HỌC  ·  NIÊN KHÓA ${chart.schoolYear}`, 72, 76);

    ctx.fillStyle = '#18181B';
    ctx.font = '700 48px "Playfair Display", Georgia, serif';
    ctx.fillText(`${chart.classLabel} — ${chart.roomName || 'Phòng học chính'}`, 72, 138);

    ctx.fillStyle = '#52525B';
    ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      `GVCN: ${chart.homeroomTeacher || 'Chưa cập nhật'}  ·  ${chart.semesterNote || ''}`,
      72,
      178
    );

    // Chalkboard & Teacher desk
    ctx.fillStyle = '#14532D';
    ctx.beginPath();
    ctx.roundRect(540, 214, 674, 58, 10);
    ctx.fill();
    ctx.fillStyle = '#F0FDF4';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    const boardTxt = `BẢNG XANH · BỤC GIẢNG (${chart.classLabel})`;
    ctx.fillText(boardTxt, 877 - ctx.measureText(boardTxt).width / 2, 251);

    // Door & Window labels
    ctx.fillStyle = '#71717A';
    ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('← CỬA RA VÀO', 72, 250);
    const winTxt = 'CỬA SỔ HÀNH LANG →';
    ctx.fillText(winTxt, LAND_W - 72 - ctx.measureText(winTxt).width, 250);

    // 4 Tổ x N rows
    const cols = 4;
    const rows = Math.min(6, Math.max(3, chart.rows || 5));
    const gridLeft = 72;
    const gridTop = 316;
    const colGap = 32;
    const colW = (LAND_W - gridLeft * 2 - colGap * (cols - 1)) / cols;
    const rowGap = 24;
    const rowH = Math.min(136, (LAND_H - gridTop - 110 - rowGap * (rows - 1)) / rows);

    for (let c = 0; c < cols; c++) {
      const cx = gridLeft + c * (colW + colGap);
      ctx.fillStyle = '#18181B';
      ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`Tổ ${c + 1}`, cx, gridTop - 16);

      for (let r = 0; r < rows; r++) {
        const ry = gridTop + r * (rowH + rowGap);
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#D4D4D8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(cx, ry, colW, rowH, 12);
        ctx.fill();
        ctx.stroke();

        // Center divider between left & right seat
        ctx.strokeStyle = '#E4E4E7';
        ctx.beginPath();
        ctx.moveTo(cx + colW / 2, ry + 12);
        ctx.lineTo(cx + colW / 2, ry + rowH - 12);
        ctx.stroke();

        for (let s = 0; s < 2; s++) {
          const seatKey = `c${c}_r${r}_s${s}`;
          const name = parseSeatLabel(chart.seats[seatKey]);
          const sx = cx + s * (colW / 2) + 14;
          const maxTextW = colW / 2 - 26;

          ctx.fillStyle = '#A1A1AA';
          ctx.font = '500 15px "JetBrains Mono", monospace';
          ctx.fillText(`B${r + 1}${s === 0 ? 'T' : 'P'}`, sx, ry + 28);

          if (name) {
            ctx.fillStyle = '#18181B';
            ctx.font = '600 19px "Plus Jakarta Sans", sans-serif';
            const lines = wrapLines(ctx, name, maxTextW, 2);
            lines.forEach((line, lIdx) => {
              ctx.fillText(line, sx, ry + 62 + lIdx * 26);
            });
          } else {
            ctx.fillStyle = '#D4D4D8';
            ctx.font = '400 17px "Plus Jakarta Sans", sans-serif';
            ctx.fillText('Trống', sx, ry + 66);
          }
        }
      }
    }

    // Footer
    ctx.strokeStyle = '#E4E4E7';
    ctx.beginPath();
    ctx.moveTo(72, LAND_H - 64);
    ctx.lineTo(LAND_W - 72, LAND_H - 64);
    ctx.stroke();
    ctx.fillStyle = '#71717A';
    ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Kỷ Yếu Lớp 10A2 · Sơ đồ chỗ ngồi ${chart.classLabel} (${chart.schoolYear})`, 72, LAND_H - 30);
    const pg = `Năm ${idx + 1} / ${sorted.length}`;
    ctx.fillText(pg, LAND_W - 72 - ctx.measureText(pg).width, LAND_H - 30);

    pdf.addImage(canvas.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 297, 210);
  });

  pdf.save(`So-Do-Lop-3-Nam-10A2-${new Date().toISOString().slice(0, 10)}.pdf`);
}
