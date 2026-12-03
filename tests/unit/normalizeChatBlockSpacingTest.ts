import normalizeChatBlockSpacing from '@libs/normalizeChatBlockSpacing';

const GAP = '<block-gap></block-gap>';

describe('normalizeChatBlockSpacing', () => {
    it('collapses repeated line breaks into a single block gap', () => {
        // Given two paragraphs separated by a varying number of blank lines
        const html = 'First paragraph<br /><br /><br />Second paragraph';

        // When the spacing is normalized
        const result = normalizeChatBlockSpacing(html);

        // Then they are separated by exactly one fixed-height gap, so the spacing doesn't depend on how many breaks were sent
        expect(result).toBe(`First paragraph${GAP}Second paragraph`);
    });

    it('keeps single line breaks inside a paragraph', () => {
        // Given lines of the same paragraph separated by a single break
        const html = 'Line one<br />Line two';

        // When the spacing is normalized
        const result = normalizeChatBlockSpacing(html);

        // Then the single break is kept, because it isn't a paragraph boundary
        expect(result).toBe(html);
    });

    it('adds a gap below a standalone bold heading written with strong or b', () => {
        // Given headings written as a bold line followed by a single break, using both tags Concierge can send
        const strongHeading = '<strong>Next steps</strong><br />Do this first';
        const bHeading = '<b>Next steps</b><br />Do this first';

        // When the spacing is normalized
        const strongResult = normalizeChatBlockSpacing(strongHeading);
        const bResult = normalizeChatBlockSpacing(bHeading);

        // Then each heading gets the same gap below it as a paragraph break
        expect(strongResult).toBe(`<strong>Next steps</strong>${GAP}Do this first`);
        expect(bResult).toBe(`<b>Next steps</b>${GAP}Do this first`);
    });

    it('treats a bold-only paragraph as a heading', () => {
        // Given a heading expressed as a paragraph that only contains bold text
        const html = '<p><strong>Summary</strong></p><p>Body text</p>';

        // When the spacing is normalized
        const result = normalizeChatBlockSpacing(html);

        // Then the heading is followed by one gap, because paragraphs have no margin of their own
        expect(result).toBe(`<strong>Summary</strong>${GAP}<p>Body text</p>`);
    });

    it('does not treat bold text inside a sentence as a heading', () => {
        // Given a line that only partly contains bold text
        const html = 'This is <strong>important</strong> text<br />Next line';

        // When the spacing is normalized
        const result = normalizeChatBlockSpacing(html);

        // Then no gap is inserted, because the line isn't a standalone heading
        expect(result).toBe(html);
    });

    it('turns lines starting with a Unicode bullet into a list', () => {
        // Given plain-text bullet lines between two paragraphs
        const html = 'Options:<br />• First option<br />• Second <em>option</em><br /><br />Pick one';

        // When the spacing is normalized
        const result = normalizeChatBlockSpacing(html);

        // Then the bullets become a real list, and the breaks and gaps around it are dropped because the list has its own margins
        expect(result).toBe('Options:<ul><li>First option</li><li>Second <em>option</em></li></ul>Pick one');
    });

    it('drops gaps and breaks next to block elements and at the message edges', () => {
        // Given blank lines at the start and end, and around an existing list and heading
        const html = '<br /><h1>Title</h1><br /><br />Intro<br /><br /><ul><li>Item</li></ul><br /><br />Outro<br /><br />';

        // When the spacing is normalized
        const result = normalizeChatBlockSpacing(html);

        // Then only the content is left, since block elements already break the line and carry their own margins
        expect(result).toBe('<h1>Title</h1>Intro<ul><li>Item</li></ul>Outro');
    });

    it('separates adjacent paragraphs with a gap', () => {
        // Given two paragraph blocks with no margin between them
        const html = '<p>First</p><p>Second</p>';

        // When the spacing is normalized
        const result = normalizeChatBlockSpacing(html);

        // Then a gap separates them like any other paragraph break
        expect(result).toBe(`<p>First</p>${GAP}<p>Second</p>`);
    });

    it('leaves code blocks and tables untouched', () => {
        // Given a code block whose blank lines are part of the code
        const html = 'Run this:<br /><pre>line 1<br /><br />• not a bullet</pre><br />Done';

        // When the spacing is normalized
        const result = normalizeChatBlockSpacing(html);

        // Then the code block content is kept as-is and only the breaks next to it are removed
        expect(result).toBe('Run this:<pre>line 1<br /><br />• not a bullet</pre>Done');
    });

    it('returns an empty string unchanged', () => {
        // Given an empty message
        // When the spacing is normalized
        // Then it stays empty
        expect(normalizeChatBlockSpacing('')).toBe('');
    });
});
