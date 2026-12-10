Image Gallery photos (image-gallery.html, built by portfolio.js)

Normally edit the photos in /panel/image-gallery: replace a photo, add photos, remove one, and change its
album, caption or year. Uploaded images are stored in Cloudflare KV (worker/gallery.js) and served at
/gallery-img/<id>; the list is KV "gallery:list".

photos.json in this folder is only the starting list, used until the list is first saved in the panel
(and by the local node server, which cannot run the Worker). Its entries:

  { "src": "assets/images/gallery/visteam-2024.jpg", "album": "VisTeam", "caption": "Lab retreat", "alt": "VisTeam members at ISR Coimbra", "year": "2024" }

album   groups the photos; the Album filter appears when there are two or more albums
sample  true only for placeholder images; while any is listed the page says they are samples.
video   optional: assets/videos/gallery/<name>.mp4; then src is its poster image. The tile gets a play mark and the
        lightbox plays it. Safari/iPhone get assets/videos/gallery/hls/<name>/index.m3u8 (make it with
        ffmpeg -i <name>.mp4 -c copy -f hls -hls_time 6 -hls_playlist_type vod …; the clip needs an audio track).

The photos are kept in the order of docs/Image-Filenames.md (Order 1 first; same number = newest first;
no number = last, newest first). Images: ≤1800 px WebP, metadata (GPS) stripped.
The top image of the page shows a random photo from the list and changes every 7 seconds.
