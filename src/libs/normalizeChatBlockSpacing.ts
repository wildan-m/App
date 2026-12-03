type Line = {
    /** The HTML of the line, without the surrounding line breaks */
    html: string;

    /** Whether the line starts with a block element, which already breaks the line before it */
    startsWithBlock: boolean;

    /** Whether the line ends with a block element, which already breaks the line after it */
    endsWithBlock: boolean;

    /** Whether the line starts with a block element that has its own margin, so no gap is needed above it */
    startsWithSpacedBlock: boolean;

    /** Whether the line ends with a block element that has its own margin, so no gap is needed below it */
    endsWithSpacedBlock: boolean;
};

type Token = (Line & {kind: 'line'}) | {kind: 'gap'} | {kind: 'list'; items: string[]};

const LINE_BREAK_REGEX = /<br\s*\/?>/i;
const PROTECTED_BLOCK_REGEX = /<(pre|table)\b[\s\S]*?<\/\1>/gi;
const PROTECTED_BLOCK_PLACEHOLDER_REGEX = /\uE000(\d+)\uE000/g;
const BLOCK_TAGS = 'ul|ol|li|h[1-6]|blockquote|pre|table|p|div|bullet-list|bullet-item|block-gap|attachment-block';
const SPACED_BLOCK_TAGS = 'ul|ol|h[1-6]|bullet-list|block-gap';
const STARTS_WITH_BLOCK_REGEX = new RegExp(`^\\s*(?:\\uE000\\d+\\uE000|<(?:${BLOCK_TAGS})\\b)`, 'i');
const ENDS_WITH_BLOCK_REGEX = new RegExp(`(?:\\uE000\\d+\\uE000|</(?:${BLOCK_TAGS})>)\\s*$`, 'i');
const STARTS_WITH_SPACED_BLOCK_REGEX = new RegExp(`^\\s*<(?:${SPACED_BLOCK_TAGS})\\b`, 'i');
const ENDS_WITH_SPACED_BLOCK_REGEX = new RegExp(`</(?:${SPACED_BLOCK_TAGS})>\\s*$`, 'i');
const UNICODE_BULLET_REGEX = /^\s*[•◦▪‣]\s+(\S[\s\S]*)$/;
const STANDALONE_BOLD_LINE_REGEX = /^\s*<(strong|b)>(?:(?!<\/?(?:strong|b)>)[\s\S])+<\/\1>\s*$/i;
const BOLD_PARAGRAPH_REGEX = /<p>\s*(<(strong|b)>(?:(?!<\/?(?:strong|b)>)[\s\S])+<\/\2>)\s*<\/p>/gi;
const ADJACENT_PARAGRAPHS_REGEX = /<\/p>\s*<p>/gi;
const BLOCK_GAP = '<block-gap></block-gap>';

function toLine(html: string): Line {
    return {
        html,
        startsWithBlock: STARTS_WITH_BLOCK_REGEX.test(html),
        endsWithBlock: ENDS_WITH_BLOCK_REGEX.test(html),
        startsWithSpacedBlock: STARTS_WITH_SPACED_BLOCK_REGEX.test(html),
        endsWithSpacedBlock: ENDS_WITH_SPACED_BLOCK_REGEX.test(html),
    };
}

function tokenize(lines: string[]): Token[] {
    const tokens: Token[] = [];
    for (const lineHTML of lines) {
        const previousToken = tokens.at(-1);
        if (!lineHTML.trim()) {
            if (previousToken && previousToken.kind !== 'gap') {
                tokens.push({kind: 'gap'});
            }
            continue;
        }

        const bulletMatch = lineHTML.match(UNICODE_BULLET_REGEX);
        if (bulletMatch?.[1]) {
            if (previousToken?.kind === 'list') {
                previousToken.items.push(bulletMatch[1]);
            } else {
                tokens.push({kind: 'list', items: [bulletMatch[1]]});
            }
            continue;
        }

        tokens.push({kind: 'line', ...toLine(lineHTML)});

        // A bold line on its own reads as a heading, so it gets the same gap as a paragraph break below it
        if (STANDALONE_BOLD_LINE_REGEX.test(lineHTML)) {
            tokens.push({kind: 'gap'});
        }
    }
    return tokens;
}

function startsWithSpacedBlock(token: Token | undefined): boolean {
    return !token || token.kind === 'list' || (token.kind === 'line' && token.startsWithSpacedBlock);
}

function endsWithSpacedBlock(token: Token | undefined): boolean {
    return !token || token.kind === 'list' || (token.kind === 'line' && token.endsWithSpacedBlock);
}

/** Drops gaps at the message edges, next to other gaps, and next to blocks that already have their own margins */
function removeRedundantGaps(tokens: Token[]): Token[] {
    const result: Token[] = [];
    for (const [index, token] of tokens.entries()) {
        if (token.kind !== 'gap') {
            result.push(token);
            continue;
        }
        const previousToken = result.at(-1);
        const nextToken = tokens.at(index + 1);
        if (previousToken?.kind === 'gap' || nextToken?.kind === 'gap' || endsWithSpacedBlock(previousToken) || startsWithSpacedBlock(nextToken)) {
            continue;
        }
        result.push(token);
    }
    return result;
}

function serialize(tokens: Token[]): string {
    let html = '';
    for (const [index, token] of tokens.entries()) {
        const previousToken = tokens.at(index - 1);
        if (token.kind === 'gap') {
            html += BLOCK_GAP;
            continue;
        }
        if (token.kind === 'list') {
            html += `<ul>${token.items.map((item) => `<li>${item}</li>`).join('')}</ul>`;
            continue;
        }
        if (index > 0 && previousToken?.kind === 'line' && !previousToken.endsWithBlock && !token.startsWithBlock) {
            html += '<br />';
        }
        html += token.html;
    }
    return html;
}

/**
 * Normalizes the vertical rhythm of a chat message's HTML: repeated line breaks and standalone bold headings become a
 * single fixed-height <block-gap>, lines starting with a Unicode bullet become a real list, and line breaks or gaps next
 * to block elements (which already break the line and carry their own margins) are removed.
 * Code blocks and tables are left untouched.
 */
function normalizeChatBlockSpacing(html: string): string {
    if (!html) {
        return html;
    }

    const protectedBlocks: string[] = [];
    const withPlaceholders = html
        .replaceAll(PROTECTED_BLOCK_REGEX, (match) => {
            protectedBlocks.push(match);
            return `\uE000${protectedBlocks.length - 1}\uE000`;
        })
        .replaceAll(BOLD_PARAGRAPH_REGEX, '$1<br />')
        .replaceAll(ADJACENT_PARAGRAPHS_REGEX, `</p>${BLOCK_GAP}<p>`);

    const tokens = removeRedundantGaps(tokenize(withPlaceholders.split(LINE_BREAK_REGEX)));
    return serialize(tokens).replaceAll(PROTECTED_BLOCK_PLACEHOLDER_REGEX, (match, index: string) => protectedBlocks.at(Number(index)) ?? match);
}

export default normalizeChatBlockSpacing;
