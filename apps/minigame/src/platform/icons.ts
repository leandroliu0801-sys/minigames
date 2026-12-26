/**
 * S3 · Canvas UI 组件库 —— 矢量小图标（24 单位盒子，描边/填充由调用方指定颜色）
 */
export type UiIconName =
  | 'star'
  | 'sparkle'
  | 'heart'
  | 'paw'
  | 'users'
  | 'clock'
  | 'gamepad'
  | 'key'
  | 'hanger'
  | 'edit'
  | 'check'
  | 'close'
  | 'chevronRight'
  | 'chevronLeft'
  | 'play'
  | 'plus'
  | 'refresh'
  | 'lock'
  | 'menu'
  | 'layers'
  | 'chat'
  | 'calendar'
  | 'shop';

export function drawIconOn(c: any, name: string, cx: number, cy: number, size: number, color: string, fill = false): void {
  c.save();
  c.translate(cx - size / 2, cy - size / 2);
  c.scale(size / 24, size / 24);
  c.strokeStyle = color;
  c.fillStyle = color;
  c.lineWidth = 2;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  switch (name) {
    case 'star': {
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 10 : 4.6;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = 12 + Math.cos(a) * r;
        const py = 12 + Math.sin(a) * r;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.fill();
      break;
    }
    case 'sparkle': {
      c.beginPath();
      c.moveTo(12, 1.5);
      c.quadraticCurveTo(13.6, 10.4, 22.5, 12);
      c.quadraticCurveTo(13.6, 13.6, 12, 22.5);
      c.quadraticCurveTo(10.4, 13.6, 1.5, 12);
      c.quadraticCurveTo(10.4, 10.4, 12, 1.5);
      c.closePath();
      c.fill();
      break;
    }
    case 'heart': {
      c.beginPath();
      c.arc(6.96, 9.36, 6.96, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(17.04, 9.36, 6.96, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.moveTo(0.72, 11.52);
      c.lineTo(23.28, 11.52);
      c.lineTo(12, 24);
      c.closePath();
      c.fill();
      break;
    }
    case 'paw': {
      c.beginPath();
      c.ellipse(12, 17.2, 7.2, 5.2, 0, 0, Math.PI * 2);
      c.fill();
      for (const [px, py, pr] of [[5.6, 10.4, 3.5], [12, 7.0, 3.8], [18.4, 10.4, 3.5]]) {
        c.beginPath();
        c.arc(px, py, pr, 0, Math.PI * 2);
        c.fill();
      }
      break;
    }
    case 'edit': {
      c.beginPath();
      c.moveTo(4, 20);
      c.lineTo(4.6, 15.8);
      c.lineTo(15.2, 5.2);
      c.lineTo(18.8, 8.8);
      c.lineTo(8.2, 19.4);
      c.closePath();
      if (fill) c.fill();
      c.stroke();
      break;
    }
    case 'hanger': {
      c.beginPath();
      c.arc(12, 6.6, 2.6, Math.PI * 0.15, Math.PI * 1.55, false);
      c.lineTo(12, 10.6);
      c.moveTo(12, 10.6);
      c.lineTo(21.2, 17.4);
      c.quadraticCurveTo(22.4, 19.4, 20.2, 19.6);
      c.lineTo(3.8, 19.6);
      c.quadraticCurveTo(1.6, 19.4, 2.8, 17.4);
      c.closePath();
      c.stroke();
      break;
    }
    case 'key': {
      c.beginPath();
      c.arc(8, 12, 4.4, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(12.4, 12);
      c.lineTo(21, 12);
      c.moveTo(17.4, 12);
      c.lineTo(17.4, 16.4);
      c.moveTo(20.4, 12);
      c.lineTo(20.4, 15.4);
      c.stroke();
      break;
    }
    case 'users': {
      c.beginPath();
      c.arc(9, 8, 3.4, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.arc(9, 19.4, 5.6, Math.PI, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.arc(17, 9.4, 2.6, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.arc(17.4, 19.6, 4.2, Math.PI * 1.25, Math.PI * 1.95);
      c.stroke();
      break;
    }
    case 'clock': {
      c.beginPath();
      c.arc(12, 12, 8.6, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(12, 6.8);
      c.lineTo(12, 12);
      c.lineTo(15.8, 13.8);
      c.stroke();
      break;
    }
    case 'gamepad': {
      c.beginPath();
      c.moveTo(7, 7);
      c.lineTo(17, 7);
      c.quadraticCurveTo(21.8, 7, 21.8, 12.5);
      c.quadraticCurveTo(21.8, 18, 17, 18);
      c.lineTo(15, 18);
      c.lineTo(13.2, 15.2);
      c.lineTo(10.8, 15.2);
      c.lineTo(9, 18);
      c.lineTo(7, 18);
      c.quadraticCurveTo(2.2, 18, 2.2, 12.5);
      c.quadraticCurveTo(2.2, 7, 7, 7);
      c.closePath();
      c.stroke();
      c.beginPath();
      c.moveTo(7.4, 10.6);
      c.lineTo(7.4, 14.4);
      c.moveTo(5.5, 12.5);
      c.lineTo(9.3, 12.5);
      c.stroke();
      c.beginPath();
      c.arc(15.8, 11.4, 1.25, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.arc(18.2, 14, 1.25, 0, Math.PI * 2);
      c.fill();
      break;
    }
    case 'check': {
      c.beginPath();
      c.moveTo(4.5, 12.5);
      c.lineTo(10, 18);
      c.lineTo(19.5, 7);
      c.stroke();
      break;
    }
    case 'close': {
      c.beginPath();
      c.moveTo(6, 6);
      c.lineTo(18, 18);
      c.moveTo(18, 6);
      c.lineTo(6, 18);
      c.stroke();
      break;
    }
    case 'chevronRight': {
      c.beginPath();
      c.moveTo(9, 4.5);
      c.lineTo(16.5, 12);
      c.lineTo(9, 19.5);
      c.stroke();
      break;
    }
    case 'chevronLeft': {
      c.beginPath();
      c.moveTo(15, 4.5);
      c.lineTo(7.5, 12);
      c.lineTo(15, 19.5);
      c.stroke();
      break;
    }
    case 'play': {
      c.beginPath();
      c.moveTo(7, 4.6);
      c.lineTo(19.5, 12);
      c.lineTo(7, 19.4);
      c.closePath();
      c.fill();
      break;
    }
    case 'plus': {
      c.beginPath();
      c.moveTo(12, 5);
      c.lineTo(12, 19);
      c.moveTo(5, 12);
      c.lineTo(19, 12);
      c.stroke();
      break;
    }
    case 'refresh': {
      c.beginPath();
      c.arc(12, 12, 7.6, Math.PI * 0.25, Math.PI * 1.75, false);
      c.stroke();
      c.beginPath();
      c.moveTo(18.4, 4.2);
      c.lineTo(19.2, 9.4);
      c.lineTo(14.2, 8.2);
      c.stroke();
      break;
    }
    case 'lock': {
      c.beginPath();
      c.arc(12, 10.4, 4.2, Math.PI, Math.PI * 2);
      c.lineTo(16.2, 12);
      c.moveTo(7.8, 10.4);
      c.lineTo(7.8, 12);
      c.stroke();
      c.beginPath();
      c.moveTo(5.6, 11.8);
      c.lineTo(18.4, 11.8);
      c.quadraticCurveTo(19.6, 11.8, 19.6, 13);
      c.lineTo(19.6, 18.4);
      c.quadraticCurveTo(19.6, 19.6, 18.4, 19.6);
      c.lineTo(5.6, 19.6);
      c.quadraticCurveTo(4.4, 19.6, 4.4, 18.4);
      c.lineTo(4.4, 13);
      c.quadraticCurveTo(4.4, 11.8, 5.6, 11.8);
      c.closePath();
      c.stroke();
      break;
    }
    case 'menu': {
      c.beginPath();
      c.moveTo(5, 7.5);
      c.lineTo(19, 7.5);
      c.moveTo(5, 12);
      c.lineTo(19, 12);
      c.moveTo(5, 16.5);
      c.lineTo(19, 16.5);
      c.stroke();
      break;
    }
    case 'layers': {
      c.beginPath();
      c.moveTo(12, 3.6);
      c.lineTo(20.4, 8.4);
      c.lineTo(12, 13.2);
      c.lineTo(3.6, 8.4);
      c.closePath();
      c.stroke();
      c.beginPath();
      c.moveTo(4.2, 12.4);
      c.lineTo(12, 16.8);
      c.lineTo(19.8, 12.4);
      c.moveTo(4.2, 16.2);
      c.lineTo(12, 20.6);
      c.lineTo(19.8, 16.2);
      c.stroke();
      break;
    }
    case 'chat': {
      c.beginPath();
      c.moveTo(5.6, 4.4);
      c.lineTo(18.4, 4.4);
      c.quadraticCurveTo(20.4, 4.4, 20.4, 6.4);
      c.lineTo(20.4, 14.4);
      c.quadraticCurveTo(20.4, 16.4, 18.4, 16.4);
      c.lineTo(11.6, 16.4);
      c.lineTo(7.4, 20.2);
      c.lineTo(7.4, 16.4);
      c.lineTo(5.6, 16.4);
      c.quadraticCurveTo(3.6, 16.4, 3.6, 14.4);
      c.lineTo(3.6, 6.4);
      c.quadraticCurveTo(3.6, 4.4, 5.6, 4.4);
      c.closePath();
      c.stroke();
      c.beginPath();
      c.moveTo(8, 9);
      c.lineTo(16, 9);
      c.moveTo(8, 12.4);
      c.lineTo(13.6, 12.4);
      c.stroke();
      break;
    }
    case 'calendar': {
      c.beginPath();
      c.moveTo(8, 5.2);
      c.lineTo(8, 3.4);
      c.moveTo(16, 5.2);
      c.lineTo(16, 3.4);
      c.stroke();
      c.beginPath();
      c.moveTo(5.4, 6.6);
      c.lineTo(18.6, 6.6);
      c.quadraticCurveTo(20, 6.6, 20, 8);
      c.lineTo(20, 18.6);
      c.quadraticCurveTo(20, 20, 18.6, 20);
      c.lineTo(5.4, 20);
      c.quadraticCurveTo(4, 20, 4, 18.6);
      c.lineTo(4, 8);
      c.quadraticCurveTo(4, 6.6, 5.4, 6.6);
      c.closePath();
      c.stroke();
      c.beginPath();
      c.moveTo(4.4, 10.4);
      c.lineTo(19.6, 10.4);
      c.stroke();
      c.beginPath();
      c.arc(9, 14.6, 1.3, 0, Math.PI * 2);
      c.arc(12.6, 14.6, 1.3, 0, Math.PI * 2);
      c.fill();
      break;
    }
    case 'shop': {
      c.beginPath();
      c.moveTo(5.4, 8.6);
      c.lineTo(18.6, 8.6);
      c.lineTo(17.7, 19.2);
      c.quadraticCurveTo(17.5, 20.6, 16.1, 20.6);
      c.lineTo(7.9, 20.6);
      c.quadraticCurveTo(6.5, 20.6, 6.3, 19.2);
      c.closePath();
      c.stroke();
      c.beginPath();
      c.moveTo(8.8, 8.6);
      c.lineTo(8.8, 7.4);
      c.arc(12, 7.4, 3.2, Math.PI, 0, false);
      c.lineTo(15.2, 8.6);
      c.stroke();
      break;
    }
    default:
      break;
  }
  c.restore();
}
