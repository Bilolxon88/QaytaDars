import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateLesson } from '../server/ai.js';

const input = {
  topic: 'Nega avtobus tormozlasa oldinga og‘amiz?',
  grade: 8,
  explanationOnly: true,
};

const explanation = {
  title: 'Inersiya',
  subject: 'Fizika',
  definition: 'Inersiya — jismning harakat holatini saqlash xususiyati.',
  simple: 'Avtobus tormozlaganda yo‘lovchining tanasi avvalgi tezlikda harakatni davom ettiradi.',
};

function mockProvider(context, replies) {
  for (const [name, value] of Object.entries({
    AI_PROVIDER: 'cloudflare',
    CLOUDFLARE_ACCOUNT_ID: 'test-account',
    CLOUDFLARE_AI_TOKEN: 'test-token',
    CLOUDFLARE_MODEL: '@cf/openai/gpt-oss-20b',
    CLOUDFLARE_LANGUAGE_MODEL: '@cf/google/gemma-4-26b-a4b-it',
  })) {
    const previous = process.env[name];
    process.env[name] = value;
    context.after(() => {
      if (previous === undefined) delete process.env[name];
      else process.env[name] = previous;
    });
  }

  const formats = [];
  context.mock.method(globalThis, 'fetch', async (_url, { body }) => {
    formats.push(JSON.parse(body).response_format.json_schema.name);
    assert.ok(replies.length, 'Unexpected provider request');
    const reply = replies.shift();
    if (reply instanceof Response) return reply;
    return Response.json({ choices: [{ message: { content: JSON.stringify(reply) } }] });
  });
  return formats;
}

test('a usable explanation opens before practice even when optional sections are missing', async context => {
  const requests = mockProvider(context, [explanation]);
  const lesson = await generateLesson(input);
  assert.equal(lesson.subject, 'Fizika');
  assert.equal(lesson.simple, explanation.definition + '\n\n' + explanation.simple);
  assert.equal(lesson.detail, '');
  assert.equal(lesson.example, '');
  assert.deepEqual(lesson.questions, []);
  assert.deepEqual(requests, ['qaytadars_explanation']);
});

test('an unusable explanation is retried with the short response format', async context => {
  const requests = mockProvider(context, [{}, explanation]);
  const lesson = await generateLesson(input);
  assert.equal(lesson.definition, explanation.definition);
  assert.deepEqual(lesson.questions, []);
  assert.deepEqual(requests, ['qaytadars_explanation', 'qaytadars_short_answer']);
});

test('a provider quota response is exposed without making a second request', async context => {
  const requests = mockProvider(context, [new Response(null, { status: 429 })]);
  await assert.rejects(generateLesson(input), { status: 429 });
  assert.deepEqual(requests, ['qaytadars_explanation']);
});
