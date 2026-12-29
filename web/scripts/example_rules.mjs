// 예시 단어 검사 규칙. 사람이 읽어야 아는 뜻풀이의 질은 검사하지 못하고,
// "한자와 한글이 서로 맞는지"처럼 기계로 확인할 수 있는 것만 본다.

const HANJA = /[\u3400-\u9fff\uf900-\ufaff]/;
const BASE = 0xac00;
const NIEUN = 2;
const RIEUL = 5;
const IEUNG = 11;

// 대표음 말고 단어 속에서 실제로 쓰이는 다른 음
export const ALT_READINGS = {
  車: ['차'], 不: ['부'], 六: ['유'], 降: ['항'], 省: ['생'], 易: ['이'], 說: ['세'],
  度: ['탁'], 更: ['갱'], 讀: ['두'], 復: ['부'], 見: ['현'], 惡: ['오'], 宿: ['수'],
  切: ['체'], 便: ['변'], 狀: ['장'], 殺: ['쇄'], 北: ['배'], 畫: ['획'], 金: ['김'],
  樂: ['악', '요'], 識: ['지'], 十: ['시'], 參: ['삼'], 洞: ['통'], 暴: ['포'],
};

function withInitial(syllable, initial) {
  const code = syllable.charCodeAt(0) - BASE;
  return String.fromCharCode(BASE + initial * 588 + (code % 588));
}

/** 이 음이 단어 속에서 가질 수 있는 소리들 (두음법칙, 활음조 포함) */
export function soundsOf(hanja, reading) {
  const out = new Set();
  for (const r of [reading, ...(ALT_READINGS[hanja] ?? [])]) {
    out.add(r);
    const initial = Math.floor((r.charCodeAt(0) - BASE) / 588);
    if (initial === RIEUL) {
      out.add(withInitial(r, NIEUN));
      out.add(withInitial(r, IEUNG));
    }
    if (initial === NIEUN) {
      out.add(withInitial(r, RIEUL));
      out.add(withInitial(r, IEUNG));
    }
  }
  return out;
}

/** 문제가 있으면 이유를, 없으면 null을 돌려준다. readings: Map<한자, 음> */
export function exampleProblem({ hanja, exampleWord, exampleMeaning }, readings) {
  if (!exampleWord || !exampleMeaning) return '예시가 없음';
  if (exampleMeaning.includes('이런 뜻으로 쓰는 한자')) return '자동으로 채운 뜻풀이';
  if (exampleWord.trim().length > 10) return '예시 단어가 10자를 넘음';
  if (exampleMeaning.trim().length > 40) return '예시 뜻이 40자를 넘음';

  const own = soundsOf(hanja, readings.get(hanja) ?? '');
  const m = exampleWord.match(/^([가-힣]+)\((.+)\)$/);
  if (!m) {
    if (!/^[가-힣]+$/.test(exampleWord)) return '형식은 "한글" 또는 "한글(漢字)"';
    return [...exampleWord].some((c) => own.has(c)) ? null : `단어에 '${readings.get(hanja)}' 음이 없음`;
  }

  // ─ 는 고유어 부분. 예: 송편(松─)
  const word = [...m[1]];
  const chars = [...m[2]];
  if (!chars.includes(hanja)) return '괄호 안에 배울 한자가 없음';
  if (chars.filter((c) => c === '─').length > 1) return '─ 는 한 번만';
  if (chars.some((c) => c !== '─' && !HANJA.test(c))) return '괄호 안에는 한자와 ─ 만';

  const dash = chars.indexOf('─');
  if (dash < 0 ? word.length !== chars.length : word.length < chars.length) return '한글과 한자의 글자 수가 다름';
  for (let i = 0; i < chars.length; i++) {
    if (chars[i] === '─') continue;
    const at = dash >= 0 && i > dash ? word.length - (chars.length - i) : i;
    const reading = readings.get(chars[i]);
    if (reading && !soundsOf(chars[i], reading).has(word[at])) {
      return `${chars[i]}(${reading})을 '${word[at]}'로 읽음`;
    }
  }
  return null;
}
