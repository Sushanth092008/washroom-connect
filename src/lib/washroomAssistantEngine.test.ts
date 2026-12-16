import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getAssistantReply, INITIAL_SUGGESTIONS } from './washroomAssistantEngine.ts';
import { TEN_OBSERVATIONS } from '../types/washroom.ts';

describe('WashroomCare Assistant Engine', () => {
  it('handles empty input gracefully', () => {
    const reply = getAssistantReply('   ');
    assert.equal(reply.intent, 'empty');
    assert.deepEqual(reply.suggestions, INITIAL_SUGGESTIONS);
  });

  it('greets users and introduces capabilities', () => {
    const reply = getAssistantReply('Hello, what can you do?');
    assert.equal(reply.intent, 'greeting');
    assert.ok(reply.text.includes('WashroomCare Assistant'));
    assert.ok(reply.actions && reply.actions.length > 0);
  });

  it('detects complaint IDs in WC-YYYY-NNNN format case-insensitively', () => {
    const reply = getAssistantReply('Can you check wc-2026-1001 for me?');
    assert.equal(reply.intent, 'complaint_id_lookup');
    assert.ok(reply.text.includes('WC-2026-1001'));
    assert.equal(reply.actions?.[0]?.route, 'tracking');
    assert.equal(reply.actions?.[0]?.params?.complaintId, 'WC-2026-1001');
    assert.equal(reply.contextUpdate.lastComplaintId, 'WC-2026-1001');
  });

  it('matches all 10 observation categories using exact project definitions', () => {
    const queries = [
      { q: 'broken tap and old washroom fixtures', expectedId: 1 },
      { q: 'there is no jet spray in cubicle', expectedId: 2 },
      { q: 'mirror is missing above sink', expectedId: 3 },
      { q: 'malfunctioning door locks wont latch', expectedId: 4 },
      { q: 'soap dispenser is empty', expectedId: 5 },
      { q: 'no hooks to hang my backpack', expectedId: 6 },
      { q: 'faulty flush is stuck', expectedId: 7 },
      { q: 'slippery floors with standing water', expectedId: 8 },
      { q: 'missing dustbins and tissues', expectedId: 9 },
      { q: 'unpleasant odour and bad smell', expectedId: 10 },
    ];

    for (const { q, expectedId } of queries) {
      const obs = TEN_OBSERVATIONS.find((o) => o.id === expectedId)!;
      const reply = getAssistantReply(q);
      assert.equal(reply.intent, 'category_detail', `Failed on query: ${q}`);
      assert.ok(reply.text.includes(obs.name), `Missing exact name for ${obs.name}`);
      assert.ok(reply.text.includes(obs.description), `Missing exact description for ${obs.name}`);
      assert.equal(reply.actions?.[0]?.route, 'report');
      assert.equal(reply.actions?.[0]?.params?.category, obs.name);
    }
  });

  it('lists all 10 categories when asked', () => {
    const reply = getAssistantReply('Show all 10 issue categories');
    assert.equal(reply.intent, 'list_categories');
    for (const obs of TEN_OBSERVATIONS) {
      assert.ok(reply.text.includes(obs.name), `Missing ${obs.name} in category list`);
    }
  });

  it('handles contextual follow-up questions about priority and reporting', () => {
    const first = getAssistantReply('The door lock is broken');
    assert.equal(first.contextUpdate.lastCategory, 'Malfunctioning Door Locks');

    const followUpPriority = getAssistantReply('What priority is it?', first.contextUpdate);
    assert.equal(followUpPriority.intent, 'followup_priority');
    assert.ok(followUpPriority.text.includes('Critical'));

    const followUpReport = getAssistantReply('report it', first.contextUpdate);
    assert.equal(followUpReport.intent, 'followup_report');
    assert.equal(followUpReport.actions?.[0]?.route, 'report');
    assert.equal(followUpReport.actions?.[0]?.params?.category, 'Malfunctioning Door Locks');
  });

  it('handles contextual follow-up for a previously detected complaint ID', () => {
    const first = getAssistantReply('WC-2026-1008');
    const followUp = getAssistantReply('track it', first.contextUpdate);
    assert.equal(followUp.intent, 'followup_track');
    assert.equal(followUp.actions?.[0]?.route, 'tracking');
    assert.equal(followUp.actions?.[0]?.params?.complaintId, 'WC-2026-1008');
  });

  it('handles washroom locator, reporting guide, tracking guide, and admin help', () => {
    const locator = getAssistantReply('Find a nearby wheelchair accessible washroom');
    assert.equal(locator.intent, 'find_washroom');
    assert.equal(locator.actions?.[0]?.route, 'locator');

    const report = getAssistantReply('How do I report an issue?');
    assert.equal(report.intent, 'report_issue');
    assert.equal(report.actions?.[0]?.route, 'report');

    const track = getAssistantReply('How do I check my complaint status?');
    assert.equal(track.intent, 'track_complaint');
    assert.equal(track.actions?.[0]?.route, 'tracking');

    const admin = getAssistantReply('Where is the admin console login?');
    assert.equal(admin.intent, 'admin_help');
    assert.equal(admin.actions?.[0]?.route, 'admin');
  });

  it('returns safe unknown-question fallback without fabricating data', () => {
    const reply = getAssistantReply('What is the weather in Tokyo tomorrow?');
    assert.equal(reply.intent, 'unknown');
    assert.equal(reply.confidence, 0);
    assert.ok(reply.text.includes('offline'));
    assert.ok(reply.suggestions && reply.suggestions.length > 0);
  });
});
