// The pictures of the demo products: one drawing for each kind of product,
// painted in the colors its products come in. scripts/draw-images.ts writes
// them to client/public/demo. Drawn for this project, so they show no real
// brand and no one else's photo.
import { COLOR_SWATCHES } from 'shopdesk-shared/colors'
import type { Color } from 'shopdesk-shared/colors'

// `fill` is the product's color. The details are black and white with some
// opacity, so they work on every color.
const DARK = 'fill="#000" fill-opacity=".22"'
const SHADE = 'fill="#000" fill-opacity=".1"'
const LIGHT = 'fill="#fff" fill-opacity=".35"'
const RUBBER = 'fill="#f8fafc" stroke="#0f172a" stroke-opacity=".25"'
const line = (d: string, width = 4) =>
  `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".3" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`
const laces = (d: string) =>
  `<path d="${d}" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#0f172a" stroke-opacity=".35" stroke-width="1.5" stroke-linecap="round"/>`

const SHOE_UPPER =
  'M66 252C62 218 66 176 80 152C84 144 94 144 100 150C116 164 138 162 150 146C156 138 166 138 172 145C194 176 224 200 264 210C306 220 336 226 340 256Z'
const SHOE_DETAILS = `<path d="M66 252C62 218 66 176 80 152C84 144 94 144 98 150C94 190 100 226 116 252Z" ${DARK}/><path d="M272 212C308 220 336 228 340 256H262C258 238 262 222 272 212Z" ${SHADE}/>${line('M124 252C150 232 176 214 186 172')}${laces('M176 158L158 176M194 176L176 194M214 191L198 209M236 202L222 219')}`

// A shoe from above and from below lies across the picture. The outline is the
// sole's, toe to the right, and the upper is the same a little smaller.
const SOLE =
  'M56 200C56 160 82 146 120 150C170 156 200 146 248 136C308 126 346 160 346 200C346 242 312 266 254 262C204 258 170 246 120 250C82 254 56 240 56 200Z'
const shoeTop = (fill: string, sole: string) =>
  `<g transform="rotate(-32 200 200)"><path d="${SOLE}" fill="${sole}" stroke="#0f172a" stroke-opacity=".25"/><g transform="translate(14 14) scale(.93)"><path d="${SOLE}" fill="${fill}"/><path d="M288 131C326 136 346 166 346 200C346 236 324 260 288 262C306 226 306 168 288 131Z" ${SHADE}/><path d="M56 200C56 172 68 156 88 151C80 184 80 218 88 249C68 244 56 228 56 200Z" ${DARK}/></g><path d="M146 172H244C262 184 262 216 244 228H146Z" fill="${fill}"/><path d="M146 172H244C262 184 262 216 244 228H146Z" ${DARK}/><ellipse cx="126" cy="200" rx="48" ry="32" fill="#1e293b"/><ellipse cx="118" cy="200" rx="34" ry="21" fill="#64748b"/>${laces('M182 168L190 232M206 166L214 234M230 164L238 236')}</g>`
const shoeSole = (sole: string, tread: string) =>
  `<g transform="rotate(-32 200 200)"><path d="${SOLE}" fill="${sole}" stroke="#0f172a" stroke-opacity=".25"/>${tread}</g>`
// The same mark at each place, such as the studs of a football boot
const repeat = (places: Array<[number, number]>, mark: string) =>
  places
    .map(([x, y]) => `<g transform="translate(${x} ${y})">${mark}</g>`)
    .join('')

const DRAWINGS = {
  shoe: (fill: string) =>
    `<path d="${SHOE_UPPER}" fill="${fill}"/>${SHOE_DETAILS}<path d="M60 250C120 262 260 260 344 252C354 278 340 296 314 296H92C66 296 54 276 60 250Z" ${RUBBER}/>${line('M66 274C140 284 270 282 346 272', 3)}`,
  'trail-shoe': (fill: string) =>
    `<path d="${SHOE_UPPER}" fill="${fill}"/>${SHOE_DETAILS}<path d="M60 250C120 262 260 260 344 252C352 268 348 280 340 286L332 300H312L306 290H288L282 300H262L256 290H238L232 300H212L206 290H188L182 300H162L156 290H138L132 300H112L106 290H92L84 300H70C58 288 56 268 60 250Z" fill="#334155"/>`,
  'football-boot': (fill: string) =>
    `<path d="${SHOE_UPPER}" fill="${fill}"/>${SHOE_DETAILS}<path d="M62 248C120 260 260 258 342 250C348 268 338 278 316 278H88C66 278 58 266 62 248Z" fill="#1e293b"/><path d="M80 276H102L98 300H84ZM118 276H140L136 300H122ZM232 276H254L250 300H236ZM272 276H294L290 300H276ZM308 276H328L324 296H312Z" fill="#475569"/>`,
  'high-top': (fill: string) =>
    `<path d="M86 256C80 210 78 150 84 104C100 94 160 90 180 100C182 130 188 156 206 176C228 200 312 200 330 252Z" fill="${fill}"/><path d="M84 104C100 94 160 90 180 100L181 118C150 110 110 112 83 122Z" ${DARK}/><path d="M250 206C296 210 322 226 330 252H240C236 232 240 216 250 206Z" ${SHADE}/>${line('M86 230C120 226 160 206 176 168')}${laces('M184 126L158 132M188 148L162 156M199 170L176 182M220 186L200 202')}<path d="M78 250C140 260 260 258 334 250C344 276 332 294 308 294H104C80 294 72 274 78 250Z" ${RUBBER}/>`,
  boot: (fill: string) =>
    `<path d="M86 254C80 206 78 136 84 92C104 82 164 80 184 90C184 126 190 154 210 172C236 194 318 196 334 250Z" fill="${fill}"/><path d="M84 92C104 82 164 80 184 90L185 112C150 104 112 106 83 114Z" ${DARK}/><path d="M256 200C304 206 328 224 334 250H246C240 230 244 212 256 200Z" ${DARK}/>${line('M85 210C120 208 156 196 180 160')}${laces('M188 120L160 126M191 142L164 150M201 164L176 176M222 180L200 196')}<path d="M76 248C140 258 260 256 338 248C348 264 346 278 338 284L332 302H308L300 290H276L268 302H244L236 290H212L204 302H180L172 290H148L140 302H116L108 290H98L90 302H76C70 288 70 264 76 248Z" fill="#292524"/>`,
  slide: (fill: string) =>
    `<path d="M56 240C120 254 240 250 344 232C356 260 344 282 316 284H90C62 284 50 264 56 240Z" fill="${fill}"/><path d="M56 240C120 254 240 250 344 232C340 222 320 222 296 226C220 238 130 232 80 226C62 224 54 230 56 240Z" ${LIGHT}/><path d="M170 244C176 190 214 164 256 168C296 172 326 200 336 236C300 246 230 252 170 244Z" fill="${fill}"/><path d="M170 244C176 190 214 164 256 168C296 172 326 200 336 236C300 246 230 252 170 244Z" ${DARK}/><path d="M206 220C222 196 248 188 272 194" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="8" stroke-linecap="round"/>`,
  't-shirt': (fill: string) =>
    `<path d="M148 84L82 114L50 180L98 204L114 180V320H286V180L302 204L350 180L318 114L252 84C240 112 160 112 148 84Z" fill="${fill}"/><path d="M148 84C160 112 240 112 252 84L240 80C228 98 172 98 160 80Z" ${DARK}/>${line('M114 180V140M286 180V140')}<path d="M114 300H286V320H114Z" ${SHADE}/>`,
  'long-sleeve': (fill: string) =>
    `<path d="M150 80L88 106L48 292L92 304L122 188V324H278V188L308 304L352 292L312 106L250 80C240 104 160 104 150 80Z" fill="${fill}"/><path d="M150 80C160 104 240 104 250 80L240 72H160Z" ${DARK}/><path d="M52 272L96 284L92 304L48 292ZM348 272L304 284L308 304L352 292Z" ${DARK}/>${line('M122 188L128 136M278 188L272 136M128 136C170 150 230 150 272 136', 3)}`,
  shorts: (fill: string) =>
    `<path d="M106 110H294L334 292L222 302L200 200L178 302L66 292Z" fill="${fill}"/><path d="M106 110H294L299 136H101Z" ${DARK}/>${line('M200 136V200M290 140L306 290M110 140L94 290', 3)}<path d="M190 136L184 172M210 136L216 172" stroke="#fff" stroke-width="5" stroke-linecap="round"/>`,
  leggings: (fill: string) =>
    `<path d="M138 64H262C276 140 272 230 254 344H212L200 164L188 344H146C128 230 124 140 138 64Z" fill="${fill}"/><path d="M138 64H262L267 98H133Z" ${DARK}/>${line('M200 98V164M264 130C258 200 252 260 240 340M136 130C142 200 148 260 160 340', 3)}<path d="M236 150H260V196H238Z" ${SHADE}/>`,
  hoodie: (fill: string) =>
    `<path d="M150 92L90 118L52 296L98 308L122 200V328H278V200L302 308L348 296L310 118L250 92Z" fill="${fill}"/><path d="M146 98C140 58 170 44 200 44C230 44 260 58 254 98C246 126 220 138 200 140C180 138 154 126 146 98Z" fill="${fill}"/><path d="M146 98C140 58 170 44 200 44C230 44 260 58 254 98C246 126 220 138 200 140C180 138 154 126 146 98Z" ${SHADE}/><path d="M168 98C166 74 182 66 200 66C218 66 234 74 232 98C226 114 212 122 200 124C188 122 174 114 168 98Z" ${DARK}/><path d="M186 124V176M214 124V176" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M152 236H248L268 292H132Z" ${DARK}/><path d="M122 308H278V328H122ZM56 278L102 290L98 308L52 296ZM344 278L298 290L302 308L348 296Z" ${SHADE}/>`,
  jacket: (fill: string) =>
    `<path d="M152 84L90 112L52 296L98 308L122 200V328H278V200L302 308L348 296L310 112L248 84Z" fill="${fill}"/><path d="M152 84L160 56H240L248 84C240 104 160 104 152 84Z" fill="${fill}"/><path d="M152 84L160 56H240L248 84C240 104 160 104 152 84Z" ${DARK}/><path d="M90 112L152 84C160 104 240 104 248 84L310 112L318 152C260 166 140 166 82 152Z" ${LIGHT}/><path d="M200 60V328" stroke="#0f172a" stroke-opacity=".55" stroke-width="5"/><path d="M194 100H206V122H194Z" fill="#e2e8f0"/>${line('M142 236L160 284M258 236L240 284', 5)}`,
  backpack: (fill: string) =>
    `<path d="M160 82C160 44 240 44 240 82" fill="none" stroke="#475569" stroke-width="12"/><path d="M104 156C104 104 140 76 200 76C260 76 296 104 296 156V304C296 326 284 336 264 336H136C116 336 104 326 104 304Z" fill="${fill}"/><path d="M104 176C74 186 72 210 72 236V280C72 296 86 300 104 298ZM296 176C326 186 328 210 328 236V280C328 296 314 300 296 298Z" fill="${fill}"/><path d="M104 176C74 186 72 210 72 236V280C72 296 86 300 104 298ZM296 176C326 186 328 210 328 236V280C328 296 314 300 296 298Z" ${DARK}/><path d="M132 220H268V300C268 310 262 314 252 314H148C138 314 132 310 132 300Z" ${DARK}/>${line('M124 156C150 140 250 140 276 156M148 244H252', 5)}<path d="M246 244V262" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`,
  bag: (fill: string) =>
    `<path d="M136 172C136 92 264 92 264 172" fill="none" stroke="#475569" stroke-width="12"/><path d="M50 196C50 170 66 160 90 160H310C334 160 350 170 350 196V270C350 296 334 306 310 306H90C66 306 50 296 50 270Z" fill="${fill}"/><path d="M50 196C50 170 66 160 90 160H104V306H90C66 306 50 296 50 270ZM350 196C350 170 334 160 310 160H296V306H310C334 306 350 296 350 270Z" ${DARK}/>${line('M118 182H282', 6)}<path d="M130 162H146V306H130ZM254 162H270V306H254Z" ${DARK}/><path d="M168 214H232V264H168Z" ${LIGHT}/>`,
  socks: (fill: string) => {
    const sock =
      'M0 0H70V130C70 146 78 154 92 164L128 190C150 206 140 238 112 238C96 238 84 232 70 222L18 184C4 174 0 162 0 146Z'
    const one = `<path d="${sock}" fill="${fill}"/><path d="M0 0H70V26H0ZM128 190C150 206 140 238 112 238C102 238 94 236 86 232C96 226 106 206 108 176ZM0 128C24 132 44 152 40 200L18 184C4 174 0 162 0 146Z" ${DARK}/>${line('M8 44H62', 5)}`
    return `<g transform="translate(76 74)">${one}</g><g transform="translate(180 96)">${one}</g>`
  },
  cap: (fill: string) =>
    `<path d="M78 236C70 150 122 102 190 102C262 102 296 158 292 230C226 214 140 216 78 236Z" fill="${fill}"/><path d="M190 102C262 102 296 158 292 230C268 224 244 221 220 220C228 176 218 132 190 102Z" ${SHADE}/>${line('M190 102C150 136 136 180 138 224M190 102C218 132 228 176 220 220', 3)}<circle cx="190" cy="102" r="8" fill="#475569"/><path d="M210 219C280 216 350 236 362 270C330 280 262 264 206 250C166 240 116 238 78 246V236C120 224 166 218 210 219Z" fill="${fill}"/><path d="M210 219C280 216 350 236 362 270C330 280 262 264 206 250C166 240 116 238 78 246V236C120 224 166 218 210 219Z" ${DARK}/>`,
  bottle: (fill: string) =>
    `<path d="M176 52H224V84H176Z" fill="#334155"/><path d="M160 82H240V116H160Z" fill="#475569"/><path d="M152 114H248C262 132 268 144 268 164V326C268 342 258 350 244 350H156C142 350 132 342 132 326V164C132 144 138 132 152 114Z" fill="${fill}"/><path d="M132 210H268V286H132Z" ${DARK}/><path d="M150 150C154 140 158 136 164 132V334H156C152 334 150 332 150 328Z" ${LIGHT}/>`,
  football: (fill: string) =>
    `<circle cx="200" cy="200" r="132" fill="${fill}"/><path d="M200 152L246 185L228 239H172L154 185Z" fill="#1e293b"/><path d="M200 152V104M246 185L292 168M228 239L258 280M172 239L142 280M154 185L108 168" stroke="#1e293b" stroke-width="7"/><path d="M200 104L164 78C186 66 214 66 236 78ZM292 168L306 126C322 144 332 168 332 192ZM258 280L302 282C286 304 266 318 244 325ZM142 280L98 282C114 304 134 318 156 325ZM108 168L94 126C78 144 68 168 68 192Z" fill="#1e293b"/><path d="M108 120C130 92 160 82 184 82C150 96 122 124 108 160C102 146 102 132 108 120Z" ${LIGHT}/>`,
  basketball: (fill: string) =>
    `<circle cx="200" cy="200" r="132" fill="${fill}"/><path d="M200 68V332M68 200H332M108 104C160 150 160 250 108 296M292 104C240 150 240 250 292 296" fill="none" stroke="#1c1917" stroke-width="7"/><path d="M112 118C134 92 158 82 182 80C152 96 128 120 116 146C110 136 108 126 112 118Z" ${LIGHT}/>`,
  mat: (fill: string) =>
    `<path d="M104 128H330V312C330 322 324 328 314 328H104Z" fill="${fill}"/><path d="M104 128H330V312C330 322 324 328 314 328H104Z" ${SHADE}/>${line('M150 150V306M196 150V306M242 150V306M288 150V306', 3)}<rect x="62" y="72" width="284" height="84" rx="42" fill="${fill}"/><circle cx="104" cy="114" r="42" ${DARK}/><path d="M104 88A26 26 0 1 1 78 114A18 18 0 1 1 104 130" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="6" stroke-linecap="round"/>`,
  band: (fill: string) =>
    `<ellipse cx="200" cy="200" rx="126" ry="76" transform="rotate(-24 200 200)" fill="none" stroke="${fill}" stroke-width="38"/><ellipse cx="200" cy="200" rx="126" ry="76" transform="rotate(-24 200 200)" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="8"/>`,
  rope: (fill: string) =>
    `<path d="M116 150C96 330 304 330 284 150" fill="none" stroke="#475569" stroke-width="9"/><path d="M116 238C150 190 250 190 284 238" fill="none" stroke="#475569" stroke-width="9"/><g transform="rotate(8 116 110)"><rect x="98" y="56" width="36" height="110" rx="16" fill="${fill}"/><path d="M98 84H134V96H98ZM98 108H134V120H98Z" ${DARK}/></g><g transform="rotate(-8 284 110)"><rect x="266" y="56" width="36" height="110" rx="16" fill="${fill}"/><path d="M266 84H302V96H266ZM266 108H302V120H266Z" ${DARK}/></g>`,
  paddle: (fill: string) =>
    `<g transform="rotate(28 200 200)"><rect x="180" y="250" width="40" height="102" rx="14" fill="#334155"/>${line('M184 280L216 270M184 300L216 290M184 320L216 310', 4)}<path d="M126 96C126 62 146 46 200 46C254 46 274 62 274 96V206C274 240 244 262 200 262C156 262 126 240 126 206Z" fill="${fill}"/><path d="M142 100C142 74 158 62 200 62C242 62 258 74 258 100V200C258 228 234 246 200 246C166 246 142 228 142 200Z" ${SHADE}/><path d="M142 170L258 110V140L142 200Z" ${LIGHT}/></g>`,
  poles: (fill: string) => {
    const pole = `<path d="M-14 0H14L10 76H-10Z" fill="#a16207"/><path d="M-9 76H9L5 246H-5Z" fill="${fill}"/><path d="M-9 130H9V142H-9ZM-8 190H8V200H-8Z" fill="#475569"/><path d="M-22 246H22V254H-22Z" fill="#334155"/><path d="M-4 254H4L1 280H-1Z" fill="#94a3b8"/><path d="M-12 8C-44 30 -36 64 -10 62" fill="none" stroke="#475569" stroke-width="5"/>`
    return `<g transform="translate(142 58) rotate(-12)">${pole}</g><g transform="translate(258 58) rotate(12)">${pole}</g>`
  },

  // The other views, listed in OTHER_VIEWS
  'shoe-top': (fill: string) => shoeTop(fill, '#f8fafc'),
  'shoe-sole': (fill: string) =>
    shoeSole(
      '#f8fafc',
      `<path d="M232 152C300 142 332 168 332 200C332 234 304 252 246 248C226 220 222 180 232 152Z" fill="${fill}"/><path d="M70 200C70 174 88 162 122 164C142 178 142 222 122 236C88 238 70 226 70 200Z" fill="${fill}"/>${line('M250 158C240 186 242 216 256 240M274 154C264 186 266 218 280 240M298 158C290 186 292 214 302 236M88 178C84 192 84 208 88 222M108 172C102 190 102 210 108 228', 6)}${line('M150 186C176 192 196 190 214 186M150 214C176 208 196 212 214 216', 4)}`,
    ),
  'trail-shoe-top': (fill: string) => shoeTop(fill, '#334155'),
  'trail-shoe-sole': (fill: string) =>
    shoeSole(
      '#334155',
      repeat(
        [
          [76, 200],
          [100, 176],
          [100, 224],
          [126, 200],
          [152, 178],
          [152, 222],
          [180, 200],
          [208, 174],
          [208, 226],
          [236, 200],
          [240, 156],
          [240, 242],
          [266, 176],
          [266, 224],
          [294, 200],
          [292, 156],
          [292, 244],
          [316, 180],
          [316, 222],
        ],
        `<path d="M-9 -10L7 0L-9 10L-3 0Z" fill="${fill}" stroke="${fill}" stroke-width="5" stroke-linejoin="round"/><path d="M-9 -10L7 0L-9 10L-3 0Z" fill="#fff" fill-opacity=".45"/>`,
      ),
    ),
  'football-boot-top': (fill: string) => shoeTop(fill, '#1e293b'),
  'football-boot-sole': (fill: string) =>
    shoeSole(
      '#1e293b',
      `<path d="M150 188C190 192 210 184 236 172V228C210 216 190 208 150 212Z" fill="${fill}"/>${repeat(
        [
          [84, 176],
          [84, 224],
          [124, 172],
          [124, 228],
          [246, 158],
          [246, 240],
          [288, 154],
          [288, 244],
          [322, 180],
          [322, 220],
          [272, 200],
        ],
        `<circle r="12" fill="#cbd5e1"/><circle r="6" fill="${fill}"/>`,
      )}`,
    ),
  't-shirt-back': (fill: string) =>
    `<path d="M148 84L82 114L50 180L98 204L114 180V320H286V180L302 204L350 180L318 114L252 84C236 94 164 94 148 84Z" fill="${fill}"/><path d="M148 84C164 94 236 94 252 84L256 92C236 106 164 106 144 92Z" ${DARK}/>${line('M114 180V140M286 180V140')}${line('M112 122C150 134 250 134 288 122', 3)}<path d="M114 300H286V320H114Z" ${SHADE}/>`,
  'long-sleeve-back': (fill: string) =>
    `<path d="M150 80L88 106L48 292L92 304L122 188V324H278V188L308 304L352 292L312 106L250 80C236 88 164 88 150 80Z" fill="${fill}"/><path d="M150 80C164 88 236 88 250 80L254 88C236 100 164 100 146 88Z" ${DARK}/><path d="M52 272L96 284L92 304L48 292ZM348 272L304 284L308 304L352 292Z" ${DARK}/>${line('M122 188L128 136M278 188L272 136M116 124C160 150 240 150 284 124M200 143V324', 3)}`,
  'hoodie-back': (fill: string) =>
    `<path d="M150 92L90 118L52 296L98 308L122 200V328H278V200L302 308L348 296L310 118L250 92Z" fill="${fill}"/><path d="M142 96C134 56 168 42 200 42C232 42 266 56 258 96C254 136 226 160 200 164C174 160 146 136 142 96Z" fill="${fill}"/><path d="M142 96C134 56 168 42 200 42C232 42 266 56 258 96C254 136 226 160 200 164C174 160 146 136 142 96Z" ${DARK}/>${line('M200 44V162')}${line('M122 200L126 146M278 200L274 146', 3)}<path d="M122 308H278V328H122ZM56 278L102 290L98 308L52 296ZM344 278L298 290L302 308L348 296Z" ${SHADE}/>`,
  'jacket-back': (fill: string) =>
    `<path d="M152 84L90 112L52 296L98 308L122 200V328H278V200L302 308L348 296L310 112L248 84Z" fill="${fill}"/><path d="M156 86L162 58H238L244 86C228 94 172 94 156 86Z" fill="${fill}"/><path d="M156 86L162 58H238L244 86C228 94 172 94 156 86Z" ${DARK}/><path d="M90 112L152 84C172 94 228 94 248 84L310 112L318 152C260 170 140 170 82 152Z" ${LIGHT}/>${line('M122 200V160M278 200V160M150 174L160 328M250 174L240 328', 3)}<path d="M176 194H224V200H176Z" fill="#e2e8f0"/><path d="M122 312H278V328H122Z" ${DARK}/>`,
  'backpack-back': (fill: string) =>
    `<path d="M160 82C160 44 240 44 240 82" fill="none" stroke="#475569" stroke-width="12"/><path d="M104 156C104 104 140 76 200 76C260 76 296 104 296 156V304C296 326 284 336 264 336H136C116 336 104 326 104 304Z" fill="${fill}"/><path d="M104 156C104 104 140 76 200 76C260 76 296 104 296 156V304C296 326 284 336 264 336H136C116 336 104 326 104 304Z" ${DARK}/><path d="M134 262H266V318H134Z" ${LIGHT}/><path d="M172 112C140 130 128 170 130 226L146 318M228 112C260 130 272 170 270 226L254 318" fill="none" stroke="#334155" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/><path d="M172 112C140 130 128 170 130 226M228 112C260 130 272 170 270 226" fill="none" stroke="${fill}" stroke-width="8" stroke-linecap="round"/><path d="M130 188H270" stroke="#1e293b" stroke-width="7"/><path d="M188 180H212V196H188Z" fill="#94a3b8"/>`,
} satisfies Record<string, (fill: string) => string>

export type Drawing = keyof typeof DRAWINGS

// What else a product of a kind shows, after its main picture
const OTHER_VIEWS: Partial<Record<Drawing, Array<Drawing>>> = {
  shoe: ['shoe-top', 'shoe-sole'],
  'trail-shoe': ['trail-shoe-top', 'trail-shoe-sole'],
  'football-boot': ['football-boot-top', 'football-boot-sole'],
  't-shirt': ['t-shirt-back'],
  'long-sleeve': ['long-sleeve-back'],
  hoodie: ['hoodie-back'],
  jacket: ['jacket-back'],
  backpack: ['backpack-back'],
}

export const viewsOf = (drawing: Drawing): Array<Drawing> => [
  drawing,
  ...(OTHER_VIEWS[drawing] ?? []),
]

// The file of a drawing, as product_images stores it. A product that comes in
// no colors gets a drawing in a color of its own.
export const drawingKey = (drawing: Drawing, color: Color | null) =>
  `demo/${drawing}${color ? `-${color}` : ''}.svg`

export const drawSvg = (drawing: Drawing, color: Color | null) => {
  // Black and white are a little off, so the details and the edges show
  const fill =
    color === 'black'
      ? '#3f3f46'
      : color === 'white'
        ? '#f8fafc'
        : color
          ? COLOR_SWATCHES[color]
          : '#0d9488'
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400"><rect width="400" height="400" fill="#dfe5ec"/>${DRAWINGS[drawing](fill)}</svg>\n`
}
