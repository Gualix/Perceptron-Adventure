import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { AdminMetricsOverviewResponse } from '../../packages/contracts/src/index';
import {
  computeUtcDateWindow,
  escapeSafeCsvCell,
  getAllowedAdminSections,
  hasAdminCapability,
  isAdminStaffRole,
  serializeRealAdminMetricsCsv,
} from './adminAccess';

describe('E13 Pure Admin RBAC & Reporting Rules (src/core/adminAccess.ts)', () => {
  it('enforces least-privilege role capabilities and section visibility', () => {
    assert.equal(isAdminStaffRole('player'), false);
    assert.equal(isAdminStaffRole('analyst'), true);
    assert.equal(isAdminStaffRole('support'), true);
    assert.equal(isAdminStaffRole('editor'), true);
    assert.equal(isAdminStaffRole('admin'), true);

    assert.deepEqual(getAllowedAdminSections('player'), []);
    assert.deepEqual(getAllowedAdminSections('analyst'), ['metrics']);
    assert.deepEqual(getAllowedAdminSections('support'), [
      'metrics',
      'accounts',
      'audit',
    ]);
    assert.deepEqual(getAllowedAdminSections('editor'), [
      'metrics',
      'content',
      'world_generator',
      'npc_studio',
      'settings',
    ]);
    assert.deepEqual(getAllowedAdminSections('admin'), [
      'metrics',
      'accounts',
      'content',
      'world_generator',
      'npc_studio',
      'settings',
      'audit',
    ]);

    assert.equal(hasAdminCapability('player', 'view_metrics'), false);
    assert.equal(hasAdminCapability('analyst', 'export_metrics'), true);
    assert.equal(hasAdminCapability('analyst', 'view_accounts'), false);
    assert.equal(hasAdminCapability('support', 'manage_account_status'), true);
    assert.equal(hasAdminCapability('support', 'manage_account_roles'), false);
    assert.equal(hasAdminCapability('support', 'export_metrics'), false);
    assert.equal(hasAdminCapability('support', 'manage_world_generator'), false);
    assert.equal(hasAdminCapability('support', 'manage_npcs'), false);
    assert.equal(hasAdminCapability('support', 'manage_system_settings'), false);
    assert.equal(hasAdminCapability('editor', 'view_content_overview'), true);
    assert.equal(hasAdminCapability('editor', 'manage_world_generator'), true);
    assert.equal(hasAdminCapability('editor', 'manage_npcs'), true);
    assert.equal(hasAdminCapability('editor', 'manage_system_settings'), true);
    assert.equal(hasAdminCapability('editor', 'view_audit_logs'), false);
    assert.equal(hasAdminCapability('admin', 'manage_account_roles'), true);
    assert.equal(hasAdminCapability('admin', 'manage_world_generator'), true);
    assert.equal(hasAdminCapability('admin', 'manage_npcs'), true);
    assert.equal(hasAdminCapability('admin', 'manage_system_settings'), true);
  });

  it('computes inclusive UTC date windows deterministically', () => {
    const fixedNow = new Date('2026-12-06T18:45:00.000Z');
    assert.deepEqual(computeUtcDateWindow('7d', fixedNow), {
      from: '2026-11-30',
      to: '2026-12-06',
    });
    assert.deepEqual(computeUtcDateWindow('30d', fixedNow), {
      from: '2026-11-07',
      to: '2026-12-06',
    });
    assert.deepEqual(computeUtcDateWindow('90d', fixedNow), {
      from: '2026-09-08',
      to: '2026-12-06',
    });
    assert.deepEqual(computeUtcDateWindow('all', fixedNow), {});
  });

  it('neutralizes spreadsheet formula injection in CSV cells and exports valid CSV', () => {
    assert.equal(escapeSafeCsvCell('=CMD()'), "'=CMD()");
    assert.equal(escapeSafeCsvCell('+1+1'), "'+1+1");
    assert.equal(escapeSafeCsvCell('-2*3'), "'-2*3");
    assert.equal(escapeSafeCsvCell('@SUM(A1:A2)'), "'@SUM(A1:A2)");
    assert.equal(escapeSafeCsvCell('normal,value'), '"normal,value"');
    assert.equal(escapeSafeCsvCell('say "hi"'), '"say ""hi"""');

    const overview: AdminMetricsOverviewResponse = {
      generatedAtUtc: '2026-12-06T12:00:00.000Z',
      actorRole: 'analyst',
      activePlayerDefinition: 'distinct_pseudo_players_with_server_verified_activity',
      retentionPolicy: {
        rawEventsDays: 90,
        dailyAggregatesMonths: 24,
      },
      platformTotals: {
        totalRegisteredAccounts: 4,
        activeAccounts: 4,
        totalSavedGames: 2,
        mfaEnabledStaff: 1,
      },
      telemetryTotals: {
        registeredPlayers: 4,
        activePlayers: 3,
        savedGames: 2,
        clientErrors: 1,
        serverVerifiedEvents: 7,
        clientReportedEvents: 5,
        completedSessions: 2,
        totalActiveSeconds: 420,
      },
      availableVersions: ['0.13.0-e13'],
      dailyMetrics: [
        {
          metricDate: '2026-12-06',
          locale: 'es',
          gameVersion: '=0.13.0-e13',
          registeredPlayers: 2,
          activePlayers: 2,
          savedGames: 1,
          clientErrors: 0,
          serverVerifiedEvents: 4,
          clientReportedEvents: 3,
          completedSessions: 1,
          totalActiveSeconds: 210,
          updatedAt: '2026-12-06T12:00:00.000Z',
        },
      ],
      eventBreakdown: [],
      territoryProgress: [],
      agentUsage: [],
    };

    const csv = serializeRealAdminMetricsCsv(overview);
    const lines = csv.trim().split('\n');
    assert.equal(lines.length, 2);
    assert.ok(lines[0]?.startsWith('metric_date,locale,game_version,'));
    assert.ok(lines[1]?.includes("'=0.13.0-e13"));
  });
});
