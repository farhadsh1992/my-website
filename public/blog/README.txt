HOW TO ADD OR EDIT A BLOG POST
==============================

Each post is a plain text file in this folder, named:

    post-1.txt
    post-2.txt
    post-3.txt
    ...

The number just needs to keep going up by one for each new post — the
blog page automatically shows every post-N.txt file it finds, newest
number first. You don't need to edit blog.html at all.

FILE FORMAT
-----------
Line 1: the post title
Line 2: the date (write it however you like, e.g. "July 2026")
Line 3: leave blank
Line 4 onward: the post text. Leave a blank line between paragraphs.

Example (post-2.txt):

    My trip to Lisbon
    August 2026

    Spent the weekend exploring Lisbon's old town. The food, the
    trams, the views from Alfama — all worth the trip.

    Already planning to go back before the year is over.

OPTIONAL: ADD A PHOTO, GIF, OR VIDEO
-------------------------------------
To show media on a post, add a file in this same folder named to
match the post number — any ONE of these extensions works:

    post-2.jpg   post-2.jpeg   post-2.png   post-2.gif   post-2.webp
    post-2.mp4   post-2.webm

Just pick whichever type fits (a still photo, an animated GIF, or a
short video) — the page checks for all of them automatically and uses
whichever one it finds. Videos play muted, looping, no sound needed.

If there's no matching file, the post just shows without one — that's
fine, nothing breaks.

OPTIONAL: LINK THE POST TO A FULL PAGE
--------------------------------------
To make the post tile clickable, put a line starting with "Link:"
right after the date (before the blank line), e.g.

    Mathematical Foundations of Machine Learning
    December 2026
    Link: blog/math-foundations/

Put the full page in its own folder inside public/blog/ (see
public/blog/math-foundations/). Covers can also be .svg files.

THAT'S IT
---------
Just add/edit the .txt file (and optionally the matching .jpg), then:

    git add public/blog/post-2.txt
    git commit -m "Add blog post about Lisbon trip"
    git push

Cloudflare rebuilds automatically and the blog page updates within a
minute or two — no other file needs to change.

NOTE ON WORD FILES: browsers can't read .docx files directly, so if you
write in Microsoft Word, use "Save As" -> "Plain Text (.txt)" before
adding it here, keeping to the format above.
