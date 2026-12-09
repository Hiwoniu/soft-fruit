// 把 test-videos/ 下视频转成 H.264 MP4、长边 1280、30fps、SDR bt709，输出到 test-videos/converted/
// 读取 manifest.json 并检查文件存在；用 -map_metadata -1 清元数据。
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const dir = 'test-videos', out = path.join(dir, 'converted');
const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
fs.mkdirSync(out, { recursive: true });
const missing = Object.values(manifest.videos).filter(v => !fs.existsSync(path.join(dir, v.file)));
if (missing.length) { console.error('缺少文件：', missing.map(v => v.file)); process.exit(1); }
const info = {};
for (const [id, v] of Object.entries(manifest.videos)) {
  const src = path.join(dir, v.file), dst = path.join(out, `${id}.mp4`);
  // 长边缩到 1280（ffmpeg 默认会按旋转信息自动转正）
  // 本机 ffmpeg 无 zscale(libzimg)：用 colorspace 把 bt2020 换到 bt709（HLG 原片按近似 bt709 曲线处理，肉眼检查颜色正常，见 DECISIONS.md）
  const vf = [
    "scale='if(gte(iw,ih),min(1280,iw),-2)':'if(gte(iw,ih),-2,min(1280,ih))'",
    'colorspace=all=bt709:iall=bt2020:fast=1', 'format=yuv420p',
  ];
  const run = (filters) => execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', src, '-map_metadata', '-1', '-vf', filters.join(','), '-r', '30', '-c:v', 'libx264', '-crf', '20', '-preset', 'fast', '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-an', '-movflags', '+faststart', dst], { stdio: 'inherit' });
  run(vf);
  const p = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries', 'stream=width,height,nb_read_frames,duration,r_frame_rate,color_transfer,color_primaries', '-of', 'json', dst]).toString()).streams[0];
  info[id] = { file: `${id}.mp4`, width: p.width, height: p.height, frames: +p.nb_read_frames, duration: +(+p.duration).toFixed(2), fps: p.r_frame_rate, transfer: p.color_transfer || 'bt709(untagged)' };
  console.log(id, JSON.stringify(info[id]));
}
fs.writeFileSync(path.join(out, 'info.json'), JSON.stringify(info, null, 2));
console.log('done');
