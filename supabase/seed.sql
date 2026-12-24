begin;
insert into public.blogs(category,title,art,body,status) values ('Reviews','Spring in seven minutes','3','Spring pairs a young shepherd with a dog in a world where the seasons need a helping hand. Its best moments arrive in the pauses between huge movements.

Watch how the dog gives the mountains scale. A tiny bounce in the foreground makes the landscape behind it feel immense.','Official');
insert into public.blogs(category,title,art,body,status) values ('Gaming','How to survive a crowded Snake board','0','Think about where your tail will be in five moves. A shortcut to the next bite can close a loop around your head.

Keep one outer lane clear as an escape route. Sweep the interior in alternating rows and take the outside lane back to the start.','Official');
insert into public.blogs(category,title,art,body,status) values ('Tech','Building a soundscape in the browser','4','Start with random numbers. Play them as audio samples and you hear a steady hiss. Pass that signal through a low-pass filter and the harsh high frequencies fall away.

In the Focus mixer, try layering a little noise over a low drone. Change just one slider at a time to hear how each sound changes your sense of space.','Official');
insert into public.blogs(category,title,art,body,status) values ('Space','What an eclipse reveals','6','During a total solar eclipse the Moon hides the bright face of the Sun. Suddenly its faint outer atmosphere comes into view. This is the corona, a halo of hot plasma shaped by magnetic fields.

Look closely at eclipse photographs taken years apart. The long streamers change shape as the Sun moves through its cycle of magnetic activity. Each image is a portrait of an invisible field.','Official');
insert into public.movies(title,art,category,mood,url) values ('Spring','3','Movie','Chill','https://www.youtube-nocookie.com/embed/WhWc3b3KhnY');
insert into public.movies(title,art,category,mood,url) values ('Agent 327','4','Movie','Action','https://www.youtube-nocookie.com/embed/mN0zIOad7lA');
insert into public.movies(title,art,category,mood,url) values ('Elephants Dream','4','Movie','Mind-Bending','https://www.youtube-nocookie.com/embed/TLkA0RELQ1g');
insert into public.movies(title,art,category,mood,url) values ('Tears of Steel','4','Movie','Action','https://www.youtube-nocookie.com/embed/R6MlUcmOul8');
insert into public.movies(title,art,category,mood,url) values ('Sintel','5','Movie','Horror','https://www.youtube-nocookie.com/embed/eRsGyueVLvQ');
insert into public.movies(title,art,category,mood,url) values ('Big Buck Bunny','3','Movie','Chill','https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ');
insert into public.games(title,art,category,url) values ('Tic Tac Toe','2','Strategy','ttt');
insert into public.games(title,art,category,url) values ('Reaction Time','1','Reflex','reaction');
insert into public.games(title,art,category,url) values ('Neon Snake','0','Classic','snake');
commit;
