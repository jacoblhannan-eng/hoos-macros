// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { editableAdapter } from '../../src/content/fields';

describe('editable text model', () => {
  it('maps block structure to newlines and replaces across inline elements', () => {
    document.body.innerHTML = '<div id="r" contenteditable="true"><p>She don\'t <b>like</b> it.</p><p>Second <i>para</i>graph.</p></div>';
    const root = document.getElementById('r');
    if (!root) throw new Error('no root');
    const a = editableAdapter(root);
    const text = a.getText();
    expect(text).toBe("She don't like it.\nSecond paragraph.\n");
    const i = text.indexOf("don't like");
    a.replace(i, i + "don't like".length, "doesn't like");
    expect(root.textContent).toBe("She doesn't like it.Second paragraph.");
    const j = a.getText().indexOf('paragraph');
    a.replace(j, j + 'paragraph'.length, 'section');
    expect(a.getText()).toBe("She doesn't like it.\nSecond section.\n");
  });
});
