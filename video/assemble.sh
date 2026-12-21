#!/usr/bin/env bash
set -euo pipefail
cd /var/tmp/tideline/video
RAW="raw/page@b5d62fe4998c4750a0350a8f82bbf158.webm"
SRC="source.mp4"
SEG="segments"
mkdir -p "$SEG" out

echo "== normalize capture =="
ffmpeg -hide_banner -loglevel error -y -i "$RAW" -vf "fps=30,scale=1920:1080,setsar=1" -c:v libx264 -crf 17 -preset fast -an "$SRC"

card() { # name duration
  ffmpeg -hide_banner -loglevel error -y -loop 1 -framerate 30 -t "$2" -i "cards/$1.png" \
    -vf "scale=1920:1080,zoompan=z='min(zoom+0.00025,1.045)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1920x1080:fps=30,format=yuv420p" \
    -t "$2" -c:v libx264 -crf 17 -preset fast -an "$SEG/$1.mp4"
}

clip() { # name start dur speed
  local speed="${4:-1}"
  local vf="fps=30,scale=1920:1080,setsar=1"
  if [ "$speed" != "1" ]; then vf="setpts=PTS/$speed,fps=30,scale=1920:1080,setsar=1"; fi
  ffmpeg -hide_banner -loglevel error -y -ss "$2" -t "$3" -i "$SRC" \
    -vf "$vf" -an -c:v libx264 -crf 17 -preset fast "$SEG/$1.mp4"
}

echo "== cards =="
card hook 8.5
card people 7.5
card problem 8.0
card signal 6.0
card sdk 3.5
card privacy 3.8
card close 6.75

echo "== product =="
clip consent 2.6 4.0
clip calibration 8.5 4.0
clip reader 14.5 4.5
clip speed 19.0 15.0 3.2
clip ring 34.3 4.0
clip article2 38.3 4.5
clip pause 44.4 3.5
clip final 48.4 2.4

echo "== concat =="
: > list.txt
for s in hook people problem signal consent calibration reader speed ring article2 pause sdk privacy final close; do
  echo "file '$SEG/$s.mp4'" >> list.txt
done
ffmpeg -hide_banner -loglevel error -y -f concat -safe 0 -i list.txt -c:v libx264 -crf 17 -preset medium -pix_fmt yuv420p concat.mp4

echo "== captions + voice =="
ffmpeg -hide_banner -loglevel error -y -i concat.mp4 -i /var/tmp/vo.mp3 \
  -filter_complex "[0:v]tpad=stop_mode=clone:stop_duration=4,subtitles=/var/tmp/vo.srt:force_style='FontName=DejaVu Sans Mono,FontSize=19,PrimaryColour=&H00F3EFE6,BackColour=&H99191B1E,BorderStyle=3,Outline=0,Shadow=0,MarginV=34'[v]" \
  -map "[v]" -map 1:a -af "loudnorm=I=-16:TP=-1.5:LRA=11" \
  -c:v libx264 -crf 18 -preset medium -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart \
  "out/tideline-demo.mp4"

echo "== done =="
ffprobe -v error -show_entries format=duration,size -of default=nw=1 "out/tideline-demo.mp4"
