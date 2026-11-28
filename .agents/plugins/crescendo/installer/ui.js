/**
 * Terminal UI helpers (zero external dependencies, Node >= 18)
 */

const os = require('os');
const path = require('path');
const readline = require('readline/promises');

const useColor = Boolean(process.stdout.isTTY && !process.env.NO_COLOR);

const c = {
  reset: useColor ? '\x1b[0m' : '',
  bold: useColor ? '\x1b[1m' : '',
  dim: useColor ? '\x1b[2m' : '',
  red: useColor ? '\x1b[31m' : '',
  green: useColor ? '\x1b[32m' : '',
  yellow: useColor ? '\x1b[33m' : '',
  blue: useColor ? '\x1b[34m' : '',
  cyan: useColor ? '\x1b[36m' : '',
  gray: useColor ? '\x1b[90m' : ''
};

function printBanner(title, subtitle) {
  const line = '─'.repeat(62);
  console.log(`\n${c.cyan}╭${line}╮${c.reset}`);
  console.log(`${c.cyan}│${c.reset}  ${c.bold}${title}${c.reset}`);
  if (subtitle) {
    console.log(`${c.cyan}│${c.reset}  ${c.dim}${subtitle}${c.reset}`);
  }
  console.log(`${c.cyan}╰${line}╯${c.reset}\n`);
}

function printSection(title) {
  console.log(`\n${c.cyan}─── ${c.bold}${title}${c.reset} ${c.cyan}${'─'.repeat(Math.max(4, 56 - title.length))}${c.reset}`);
}

function info(msg) {
  console.log(`${c.blue}ℹ${c.reset}  ${msg}`);
}

function success(msg) {
  console.log(`${c.green}✅${c.reset} ${msg}`);
}

function warn(msg) {
  console.log(`${c.yellow}⚠️${c.reset}  ${msg}`);
}

function error(msg) {
  console.error(`${c.red}❌${c.reset} ${msg}`);
}

/**
 * Cleans a file/directory path pasted or dragged & dropped into a terminal.
 */
function cleanDraggedPath(rawInput, homeDir = os.homedir()) {
  if (typeof rawInput !== 'string') return '';
  let cleaned = rawInput.trim();
  if (!cleaned) return '';

  // Strip surrounding matching quotes ('...' or "...")
  if (
    (cleaned.startsWith("'") && cleaned.endsWith("'") && cleaned.length >= 2) ||
    (cleaned.startsWith('"') && cleaned.endsWith('"') && cleaned.length >= 2)
  ) {
    cleaned = cleaned.slice(1, -1);
  }

  // Unescape backslash-escaped characters common in POSIX drag-and-drop (e.g. "\ ", "\(", "\)")
  if (process.platform !== 'win32') {
    cleaned = cleaned.replace(/\\([ ()[\]{}'"&!#$^;])/g, '$1');
  }

  // Expand ~ or ~/
  if (cleaned === '~') {
    cleaned = homeDir;
  } else if (cleaned.startsWith('~/') || cleaned.startsWith('~\\')) {
    cleaned = path.join(homeDir, cleaned.slice(2));
  }

  return cleaned.trim();
}

function maskSecret(value) {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (trimmed.length <= 8) return '****';
  return `${trimmed.slice(0, 6)}...${trimmed.slice(-4)}`;
}

function createPrompter(input = process.stdin, output = process.stdout) {
  const rl = readline.createInterface({ input, output });

  async function ask(question, defaultValue = '') {
    const suffix = defaultValue ? ` ${c.dim}[${defaultValue}]${c.reset}` : '';
    const answer = await rl.question(`${c.bold}?${c.reset} ${question}${suffix}: `);
    const trimmed = answer.trim();
    return trimmed === '' ? defaultValue : trimmed;
  }

  async function askYesNo(question, defaultYes = true) {
    const hint = defaultYes ? 'Y/n' : 'y/N';
    const answer = await rl.question(`${c.bold}?${c.reset} ${question} ${c.dim}(${hint})${c.reset}: `);
    const norm = answer.trim().toLowerCase();
    if (!norm) return defaultYes;
    if (['y', 'yes', 's', 'si', 'sì', '1', 'true'].includes(norm)) return true;
    if (['n', 'no', '0', 'false'].includes(norm)) return false;
    return defaultYes;
  }

  async function askChoice(question, options, defaultIndex = 0) {
    console.log(`${c.bold}?${c.reset} ${question}`);
    options.forEach((opt, idx) => {
      const marker = idx === defaultIndex ? `${c.cyan}❯${c.reset}` : ' ';
      const defTag = idx === defaultIndex ? ` ${c.dim}(default)${c.reset}` : '';
      const desc = opt.description ? `\n     ${c.dim}${opt.description}${c.reset}` : '';
      console.log(`  ${marker} [${idx + 1}] ${opt.label}${defTag}${desc}`);
    });

    while (true) {
      const raw = await rl.question(`${c.cyan}>${c.reset} `);
      const trimmed = raw.trim();
      if (!trimmed) return options[defaultIndex].value;
      const num = Number(trimmed);
      if (Number.isInteger(num) && num >= 1 && num <= options.length) {
        return options[num - 1].value;
      }
      // Allow matching by value directly
      const byValue = options.find(o => o.value.toLowerCase() === trimmed.toLowerCase());
      if (byValue) return byValue.value;
      warn(`1-${options.length}`);
    }
  }

  async function askMultiChoice(question, options, defaultIndices = [0], hintText = '') {
    console.log(`${c.bold}?${c.reset} ${question}`);
    options.forEach((opt, idx) => {
      const isDef = defaultIndices.includes(idx);
      const badge = isDef ? `${c.green}*${c.reset}` : ' ';
      const desc = opt.description ? ` ${c.dim}— ${opt.description}${c.reset}` : '';
      console.log(`  [${idx + 1}] ${badge} ${opt.label}${desc}`);
    });
    if (hintText) {
      console.log(`  ${c.dim}${hintText}${c.reset}`);
    }

    while (true) {
      const defStr = defaultIndices.map(i => i + 1).join(',');
      const raw = await rl.question(`${c.cyan}>${c.reset} ${c.dim}[${defStr}]${c.reset} `);
      const trimmed = raw.trim();
      if (!trimmed) {
        return defaultIndices.map(i => options[i].value);
      }
      if (['all', 'tutti', '*'].includes(trimmed.toLowerCase())) {
        return options.map(o => o.value);
      }
      const parts = trimmed.split(/[\s,;]+/).filter(Boolean);
      const selected = [];
      let valid = true;
      for (const p of parts) {
        const num = Number(p);
        if (Number.isInteger(num) && num >= 1 && num <= options.length) {
          const val = options[num - 1].value;
          if (!selected.includes(val)) selected.push(val);
        } else {
          valid = false;
          break;
        }
      }
      if (valid && selected.length > 0) {
        return selected;
      }
      warn(`1-${options.length}`);
    }
  }

  async function askMultilineJson(promptLabel, endInstruction) {
    console.log(`${c.bold}?${c.reset} ${promptLabel}`);
    console.log(`  ${c.dim}${endInstruction}${c.reset}`);
    const lines = [];
    while (true) {
      const line = await rl.question('');
      if (line.trim().toUpperCase() === 'END') {
        break;
      }
      lines.push(line);
      const candidate = lines.join('\n').trim();
      if (candidate.startsWith('{') && candidate.endsWith('}')) {
        try {
          JSON.parse(candidate);
          break;
        } catch {
          // Keep reading until JSON is complete
        }
      }
    }
    return lines.join('\n').trim();
  }

  function close() {
    rl.close();
  }

  return {
    ask,
    askYesNo,
    askChoice,
    askMultiChoice,
    askMultilineJson,
    close
  };
}

module.exports = {
  c,
  printBanner,
  printSection,
  info,
  success,
  warn,
  error,
  cleanDraggedPath,
  maskSecret,
  createPrompter
};
