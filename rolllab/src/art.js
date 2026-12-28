/* Original RollLab stickers. All artwork is local and self-contained. */
(function (root) {
  'use strict';
  const path = (d, fill, stroke = 'none', width = 2.5) =>
    `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
  const oval = (x, y, rx, ry, fill) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
  const line = (d, color, width) => path(d, 'none', color, width);
  const mirror = part => `${part}<g transform="translate(64 0) scale(-1 1)">${part}</g>`;
  const sparkle = (x, y, s, fill) => `<g transform="translate(${x} ${y}) scale(${s})">${path('M0-7Q1-1 6 0 1 1 0 7-1 1-6 0-1-1 0-7Z', fill)}</g>`;
  const eyes = (x, y, shade = '#30223a') => mirror(
    oval(x, y, 3.25, 4.6, shade) + oval(x - 0.9, y - 1.7, 1.22, 1.42, '#fff'));
  const cheeks = (x, y, shade = '#ff9a9c') => mirror(oval(x, y, 3.8, 1.95, shade));
  const nose = (y, color = '#402939') =>
    `<g transform="translate(0 ${y})">` + path('M29-1Q32-3 35-1 36 0 32 3 28 0 29-1Z', color) +
    line('M27.5 3.3Q30 6 32 2.3 34 6 36.5 3.3', color, 1.8) + '</g>';
  const shine = (d, color = '#fff9') => line(d, color, 2.8);
  const art = {};

  // Front-facing animals share a few expression details, with individually drawn silhouettes.
  art.dog =
    path('M9 30Q10 14 23 12Q32 10 41 12Q54 13 55 30L56 43Q56 55 42 57Q32 59 22 57Q8 55 8 43Z', '#d88748', '#67391f') +
    path('M10 32Q10 16 23 13Q32 11 41 13Q54 15 54 30V39Q54 51 41 53Q32 55 23 53Q10 51 10 39Z', '#ffbe72') +
    path('M27 14Q32 13 37 14L35 22Q34 28 38 36Q47 38 46 46Q46 54 32 55Q18 54 18 46Q17 38 26 36Q30 27 29 23Z', '#fff3cd') +
    mirror(path('M18 13Q10 9 5 18Q0 30 3 37Q6 42 11 38L18 20Q20 15 18 13Z', '#854624', '#65361f') +
      path('M17 15Q11 12 7 19Q4 25 4 31L9 29Z', '#b96a36') + shine('M8 21Q10 16 13 16', '#f59852')) +
    shine('M22 18Q23 16 26 16') + cheeks(15.5, 43) + eyes(20, 36) +
    path('M29 46H35V50Q32 54 29 50Z', '#fa7882', '#502e26', 1.5) + nose(42);

  art.bunny =
    mirror(path('M15 29Q6 7 14 3Q23-2 28 24Z', '#fffdfb', '#80647c') +
      path('M17 25Q12 9 16 8Q21 7 24 24Z', '#ffacbf')) +
    path('M10 38Q10 22 31 21Q54 20 55 39Q61 56 42 59Q31 61 20 59Q3 55 10 38Z', '#e2dcec', '#80647c') +
    path('M11 38Q12 23 31 22Q52 21 54 38Q57 52 42 55Q31 57 20 55Q7 52 11 38Z', '#fffcfa') +
    cheeks(15.5, 47, '#ffb4ca') + eyes(21, 41) + nose(45, '#81445e') +
    mirror(line('m13 46-1 2m4-2-1 2', '#f4809e', 1.2));

  art.fox =
    mirror(path('M8 30Q3 20 5 8Q13 8 24 18Z', '#f88736', '#7c3927') +
      path('M8 13L12 25L19 20Z', '#6e3b36') + path('M5 8Q9 8 13 11L6 16Z', '#623830')) +
    path('M10 28Q16 15 32 15Q48 15 54 28L61 38L57 39L60 44Q54 55 32 59Q12 56 4 44L7 39L3 38Z', '#ed5c21', '#7b3a29') +
    path('M9 32Q14 17 32 16Q51 17 55 33L53 45H12Z', '#ff8c34') +
    mirror(path('M6 44Q13 36 27 43L32 47V57Q14 55 6 44Z', '#fff2cf')) +
    path('M23 45L32 42L41 45L32 57Z', '#fff2cf') +
    mirror(line('M17 27L21 26', '#ffe497', 3)) + cheeks(14.5, 44) + eyes(20.5, 37) + nose(44);

  art.wolf =
    mirror(path('M8 31Q5 21 10 5L25 17Z', '#6eb0f9', '#285490') + path('M12 12L13 24L20 19Z', '#d1f5ff')) +
    path('M6 27L11 28Q12 20 23 16L19 11L30 14L39 9L38 15Q50 17 53 28L59 26L56 36L62 39L56 45L59 47Q53 55 32 59Q12 56 5 47L8 45L2 39L8 36Z', '#70bcfc', '#285490') +
    path('M32 32L25 19L20 23L25 31L13 27L10 33L14 41H50L54 33L51 27L39 31L44 22L39 19Z', '#468be6') +
    path('M6 40L15 40L11 36Q23 36 32 45Q41 36 53 36L49 40L58 40L51 46L55 47Q50 54 32 57Q14 54 9 47L13 46Z', '#dcf8ff') +
    mirror(line('M16 29L24 32', '#c7faff', 3)) + eyes(20.5, 38, '#162e68') + nose(44, '#1f3762') +
    sparkle(32, 24, 0.7, 'white');

  art.dragon =
    mirror(path('M13 31L3 23L6 37L2 42Q5 46 15 46Z', '#ff8d18', '#a74a12') +
      path('M16 25Q6 19 11 4Q14 13 23 15Z', '#ffc23c', '#a74a12') +
      path('M13 11L16 19L19 16Z', '#fff4a0')) +
    path('M9 32Q9 16 25 16L24 11L29 13L32 5L36 13L41 11L40 16Q55 17 55 32L56 44Q55 57 32 58Q9 57 8 44Z', '#ed8b1c', '#9e4416') +
    path('M10 32Q10 16 26 17L32 13L39 17Q54 17 54 32V39Q53 52 32 54Q10 52 10 40Z', '#ffcc36') +
    mirror(line('M15 29L22 31', '#fff3a6', 3)) + eyes(20, 36, '#602718') +
    path('M17 47Q18 40 26 42L32 43L38 42Q46 40 47 47V51Q46 58 32 58Q18 58 17 51Z', '#fff4b2', '#b5661c', 2) +
    mirror(oval(26, 47, 1.6, 2, '#875027')) + line('M28 52Q32 55 36 52', '#945020', 1.6) +
    sparkle(32, 25, 0.85, '#fff') + sparkle(56, 13, 0.65, '#ffb220');

  art.cat =
    mirror(path('M9 33Q4 24 7 7Q17 8 25 18Z', '#6544b1', '#352062') + path('M11 13L13 23L20 19Z', '#ff85de')) +
    path('M8 29Q14 17 32 17Q50 17 56 29L56 43Q56 58 32 58Q8 58 8 43Z', '#422880', '#352062') +
    path('M9 30Q16 18 32 18Q48 18 55 30L54 40Q54 53 32 53Q10 53 10 40Z', '#7451c5') +
    path('M10 32L21 35L10 38L17 42L11 44Q17 54 32 53Q49 53 53 44L47 42L54 38L43 35L54 32Q43 26 32 35Q21 26 10 32Z', '#533397') +
    mirror(oval(20.5, 38, 4.6, 5.9, '#fd97ec')) + eyes(20.5, 38, '#28124b') +
    mirror(line('M12 44L3 42M12 48L4 50', '#412478', 1.8)) + nose(43, '#ffb5e8') +
    sparkle(32, 25, 1, '#ffe988') + sparkle(57, 8, 0.83, '#af68fa') + sparkle(3, 27, 0.55, '#e167e5');

  art.frog =
    path('M8 33Q5 9 21 12Q28 12 32 18Q36 12 43 12Q59 9 56 33Q66 50 47 56H17Q-2 50 8 33Z', '#85da6f', '#2e6b4c') +
    oval(32, 46, 22, 10, '#e6f8a8') + cheeks(14, 36) + eyes(19, 25) +
    line('M24 37Q32 43 40 37', '#2e5947', 2.5);

  art.bee =
    mirror(path('M29 30Q1-4 4 26Q3 35 14 36Z', '#d2f5ff', '#465475') +
      line('M28 20L19 9', '#633721', 2.5) + oval(19, 8, 3, 3, '#633721')) +
    path('M7 34Q10 17 32 18Q54 17 57 34Q58 56 32 58Q6 56 7 34Z', '#ffd351', '#633721') +
    path('M10 46Q32 55 54 46L49 52Q32 60 15 52Z', '#62382d') +
    cheeks(13, 40) + eyes(19, 34) + nose(37);

  art.egg =
    path('M32 3C45 3 55 25 55 39C55 52 45 61 32 61S9 52 9 39C9 24 19 3 32 3Z', '#d6c8ff', '#5335ac', 3) +
    path('M31 5Q49 8 48 36Q45 59 18 53C3 42 17 5 31 5Z', '#f1ebff') +
    path('M45 15Q40 20 44 25Q46 29 51 28Q49 21 45 15Z', '#8f66fd') +
    oval(23, 24, 6, 7.5, '#9970ff') + oval(36, 41, 8, 8.5, '#7b51ed') +
    path('M11 37Q19 36 19 44Q18 49 14 49Q10 45 11 37', '#9063fe') +
    shine('M30 10Q27 11 25 14', 'white') + sparkle(54, 12, 1, '#f3ab2b') + sparkle(9, 19, 0.8, '#a175ff');

  art.coin =
    path('M6 32a26 26 0 1 1 52 0 26 26 0 1 1-52 0Z', '#ffba24', '#a6541c', 3) +
    oval(32, 30, 24, 22, '#ffe06a') + oval(32, 32, 18, 18, '#ed921e') + oval(32, 34, 16, 15.5, '#ffb326') +
    path('M32 21L36 28L44 30L38 35L39 43L32 39L25 43L26 35L20 30L28 28Z', '#fff6a6') +
    sparkle(50, 12, 1, 'white');

  art.gem = path('M5 26L17 11H47L59 26L32 56Z', '#3b7ffd', '#3347a5', 3) +
    path('M7 26L18 12H46L57 26Z', '#8de6ff') + path('M20 26L32 12L44 26L32 54Z', '#62b9ff') +
    path('M20 26L32 12L44 26Z', '#e2ffff') + sparkle(14, 16, 1.2, 'white');

  art.potion =
    path('M24 22V8H40V22C62 32 56 60 32 60S2 32 24 22Z', '#e6dbff', '#683993') +
    path('M15 36Q24 32 32 36Q41 40 49 36Q54 55 32 56Q11 54 15 36Z', '#dc4bb0') +
    path('M23 4H41L39 14H25Z', '#eea352', '#874834') +
    path('M21 14Q19 10 23 10H41Q45 10 43 16H21Z', '#bda8fe', '#683993') +
    shine('M19 36L24 30', '#fff') + sparkle(36, 44, 1, '#ffe0ff');

  art.sword =
    path('M15 39L11 33L16 29L21 34L47 6L59 5L58 17L30 43L35 48L31 53L24 48L13 60L4 51Z', '#8164ed', '#483689', 3) +
    path('M21 35L48 8L57 7L29 43Z', '#d0f6ff') + path('M57 7L56 16L29 43L25 39Z', '#72c4ff') +
    line('M15 34L30 49M8 51L13 56', '#ffd443', 6) + sparkle(43, 11, 0.8, '#fff');

  art.chest =
    path('M5 28Q5 10 19 10H45Q59 10 59 28V51Q59 55 55 55H9Q5 55 5 51Z', '#e47e39', '#793f27', 3) +
    path('M7 35H57V51H7Z', '#b35836') + path('M11 15Q14 11 19 12V53H11ZM45 12Q50 11 53 15V53H45Z', '#ffcb37') +
    path('M5 27H59V34H5Z', '#ffce4a', '#794027', 2) +
    path('M24 26H40V42H24Z', '#ffe57b', '#794027', 2) + oval(32, 33, 3, 3, '#683527') +
    line('M32 33V38', '#683527', 3) + sparkle(48, 13, 1, '#fff');

  art.star = path('M32 4L40 21L59 25L46 38L48 57L32 48L16 57L18 38L5 25L24 21Z', '#ffca43', '#b4651b', 3) +
    path('M32 9L37 22L32 33L20 48L22 36L11 26L26 24Z', '#ffeb83') + sparkle(48, 10, 0.95, '#f6a311');

  art.crown = path('M5 19L21 28L32 9L43 28L59 19L53 53H11Z', '#ffce43', '#9d541c', 3) +
    path('M10 39H54L52 49H12Z', '#ef941d') + path('M32 24L40 34L32 44L24 34Z', '#ee4f88', '#b93d5a') +
    mirror(oval(6, 17, 4.5, 4.5, '#ffae12')) + oval(32, 8, 4.5, 4.5, '#ffae12');

  art.crystal = path('M16 45L21 18L38 3L50 23L42 53L24 60Z', '#8c55f2', '#512592', 3) +
    path('M23 19L37 6L32 28L18 45Z', '#eeb6ff') + path('M32 28L48 24L41 51L25 57Z', '#5f22d9') +
    sparkle(15, 19, 1.2, '#e265fb') + sparkle(49, 42, 1, '#ff87ef');

  art.box = path('M6 17L32 5L58 17V47L32 60L6 47Z', '#efb77d', '#865535', 3) +
    path('M8 18L32 7L56 18L32 30Z', '#ffe5aa') + path('M32 30L56 18V46L32 58Z', '#c88a57') +
    path('M14 14L22 10L49 22V35L41 39V26Z', '#fff9d6');

  root.sticker = (key, size = 40) =>
    `<svg class="sticker" width="${size}" height="${size}" viewBox="0 0 64 64" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true" focusable="false">${art[key] || art.box}</svg>`;
})(globalThis);
