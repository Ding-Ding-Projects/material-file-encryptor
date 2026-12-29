import test from 'node:test';
import assert from 'node:assert/strict';
import {FAQ_ITEMS, FAQ_TOPICS, faqMarkdown} from '../src/shared/faq.js';

test('the bilingual catalogue covers distinct tasks and keeps the home selection short', () => {
  assert.ok(FAQ_ITEMS.length >= 100);
  assert.ok(Object.keys(FAQ_TOPICS).length >= 15);
  for (const topic of Object.keys(FAQ_TOPICS)) {
    assert.ok(FAQ_ITEMS.filter(entry => entry.topic === topic).length >= 2, topic);
  }
  for (const language of ['en', 'yue']) {
    const questions = new Set();
    for (const entry of FAQ_ITEMS) {
      assert.ok(entry.page && entry.article, entry.id);
      assert.ok(!questions.has(entry.question[language]), entry.id);
      questions.add(entry.question[language]);
      assert.doesNotMatch(entry.question[language] + entry.answer[language], /\bFAQ\b/i);
    }
  }
  assert.deepEqual(FAQ_ITEMS.filter(entry => entry.home).map(entry => entry.id),
    ['cloud-account', 'website-is-not-the-app', 'encrypted-is-not-uploaded', 'download-release']);
  assert.doesNotMatch(faqMarkdown().replace(/\]\([^)]+\)/g, ']'), /\bFAQ\b/i);
});

test('backup limits, dates and inspection reports retain their distinctions', () => {
  const answers = new Map(FAQ_ITEMS.map(entry => [entry.id, entry.answer.en]));
  assert.match(answers.get('upload-large'), /no fixed total upload quota.*including history.*provider limits/);
  assert.match(answers.get('upload-edits'), /pending for another sync/);
  assert.match(answers.get('date-unknown'), /unknown instead of using the modified date/);
  assert.match(answers.get('report-run'), /no services.*runnable image/);
  assert.match(answers.get('report-restore'), /progress metadata only/);
});
