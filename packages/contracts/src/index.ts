import { z } from 'zod';

/**
 * Shared Zod contracts for PERCEPTRON (PLAN_MAESTRO_PERCEPTRON.md §4, §8, §10).
 * Imported by both backend (`apps/api`) and frontend (`src`) with zero Node/DOM coupling.
 */

export const LocaleCodeSchema = z.enum(['es', 'en', 'pt-BR', 'ja', 'hi']);
export type ContractLocaleCode = z.infer<typeof LocaleCodeSchema>;

export const PrimaryAgentIdSchema = z.enum([
  'nimbo',
  'pixel',
  'vector',
  'crono',
  'lumo',
  'nodo',
  'prisma',
]);
export type PrimaryAgentId = z.infer<typeof PrimaryAgentIdSchema>;

export const UserRoleSchema = z.enum(['player', 'analyst', 'support', 'editor', 'admin']);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const SaveSlotNumberSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);
export type ContractSaveSlotNumber = z.infer<typeof SaveSlotNumberSchema>;

export const CanonicalAgentSchema = z.object({
  id: PrimaryAgentIdSchema,
  displayName: z.string().min(1).max(40),
  domainKey: z.string().min(1).max(60),
  initialEncounterKey: z.string().min(1).max(80),
  minigameKey: z.string().min(1).max(80),
  slotOrder: z.number().int().min(1).max(7),
});
export type CanonicalAgentContract = z.infer<typeof CanonicalAgentSchema>;

export const SaveGamePayloadSchema = z
  .object({
    protagonistName: z.string().min(2).max(60),
    regionId: z.string().min(1).max(64),
    safePointId: z.string().min(1).max(64),
    introCompleted: z.boolean(),
    activeAgentIds: z.array(PrimaryAgentIdSchema).max(3),
    storyFlags: z.record(z.string().max(64), z.boolean()),
    chapterKey: z.string().min(1).max(80).optional(),
    playMinutes: z.number().int().min(0).max(99999).optional(),
    appearance: z.record(z.string().max(40), z.string().max(64)).optional(),
  })
  .strict();
export type SaveGamePayload = z.infer<typeof SaveGamePayloadSchema>;

export const SaveGameContractSchema = z.object({
  id: z.string().uuid(),
  ownerId: z.string().uuid(),
  slotNumber: SaveSlotNumberSchema,
  schemaVersion: z.number().int().positive(),
  contentVersion: z.string().min(1).max(32),
  revision: z.number().int().nonnegative(),
  updatedAt: z.string().datetime(),
  payload: SaveGamePayloadSchema,
});
export type SaveGameContract = z.infer<typeof SaveGameContractSchema>;

export const GameEventTypeSchema = z.enum([
  'session_started',
  'session_ended',
  'intro_completed',
  'character_created',
  'save_synced',
  'quest_completed',
  'region_entered',
  'agent_recruited',
  'agent_evolved',
  'encounter_completed',
  'minigame_completed',
  'training_completed',
  'client_error',
]);

export const GameEventSourceSchema = z.enum(['server-verified', 'client-reported']);

export const GameEventContractSchema = z.object({
  uuid: z.string().uuid(),
  eventType: GameEventTypeSchema,
  source: GameEventSourceSchema,
  schemaVersion: z.number().int().positive(),
  gameVersion: z.string().min(1).max(32),
  locale: LocaleCodeSchema,
  payload: z.record(
    z.string().max(64),
    z.union([z.string().max(200), z.number(), z.boolean()])
  ),
});
export type GameEventContract = z.infer<typeof GameEventContractSchema>;

export const DatabaseEngineLabelSchema = z.enum(['postgresql', 'pglite']);
export type DatabaseEngineLabel = z.infer<typeof DatabaseEngineLabelSchema>;

export const DatabaseStorageModeSchema = z.enum([
  'remote-postgres',
  'persistent-disk',
  'in-memory',
]);
export type DatabaseStorageMode = z.infer<typeof DatabaseStorageModeSchema>;

export const HealthResponseSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  service: z.literal('perceptron-api'),
  version: z.string().min(1),
  timestampUtc: z.string().datetime(),
  database: z.object({
    connected: z.boolean(),
    engine: DatabaseEngineLabelSchema,
    storageMode: DatabaseStorageModeSchema,
    environment: z.enum(['development', 'test', 'production']),
    latencyMs: z.number().nonnegative().nullable(),
    appliedMigrations: z.number().int().nonnegative(),
  }),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

export const ApiMetaResponseSchema = z.object({
  service: z.literal('perceptron-api'),
  version: z.string().min(1),
  stage: z.enum(['E09', 'E10', 'E11', 'E12', 'E13']),
  supportedLocales: z.array(LocaleCodeSchema).length(5),
  territoriesCount: z.literal(5),
  maxActiveAgents: z.literal(3),
  maxAgentLevel: z.literal(30),
  canonicalAgents: z.array(CanonicalAgentSchema).length(7),
});
export type ApiMetaResponse = z.infer<typeof ApiMetaResponseSchema>;

export const ApiErrorResponseSchema = z.object({
  code: z.string().min(1),
  message: z.string().min(1),
  requestId: z.string().min(1),
});
export type ApiErrorResponse = z.infer<typeof ApiErrorResponseSchema>;

// --- E10: Real Account, Session, RBAC, Recovery & TOTP MFA Contracts ---

export const UsernameSchema = z
  .string()
  .trim()
  .min(3)
  .max(32)
  .regex(/^[a-zA-Z0-9._-]+$/, 'Username may only contain letters, digits, ., _, and -.');

/**
 * Long-password policy (PLAN_MAESTRO §8 & NIST SP 800-63B):
 * minimum 12 chars, maximum 128 chars, no arbitrary composition restrictions.
 */
export const PasswordSchema = z.string().min(12).max(128);

export const RecoveryEmailSchema = z.string().trim().email().max(254);

export const RegisterRequestSchema = z
  .object({
    username: UsernameSchema,
    password: PasswordSchema,
    recoveryEmail: RecoveryEmailSchema.optional(),
    locale: LocaleCodeSchema.optional(),
  })
  .strict();
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

export const AuthProviderSchema = z.enum(['password', 'google']);
export type AuthProvider = z.infer<typeof AuthProviderSchema>;

export const LoginIdentifierSchema = z.union([UsernameSchema, RecoveryEmailSchema]);

export const LoginRequestSchema = z
  .object({
    username: LoginIdentifierSchema,
    password: z.string().min(1).max(128),
  })
  .strict();
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const RecoveryRequestSchema = z
  .object({
    identifier: z.string().trim().min(3).max(254),
  })
  .strict();
export type RecoveryRequest = z.infer<typeof RecoveryRequestSchema>;

export const RecoveryConfirmSchema = z
  .object({
    token: z.string().trim().min(32).max(128),
    newPassword: PasswordSchema,
  })
  .strict();
export type RecoveryConfirm = z.infer<typeof RecoveryConfirmSchema>;

export const EmailVerifyConfirmSchema = z
  .object({
    token: z.string().trim().min(32).max(128),
  })
  .strict();
export type EmailVerifyConfirm = z.infer<typeof EmailVerifyConfirmSchema>;

export const MfaVerifyRequestSchema = z
  .object({
    code: z.string().trim().min(6).max(32),
  })
  .strict();
export type MfaVerifyRequest = z.infer<typeof MfaVerifyRequestSchema>;

export const UpdateProfileRequestSchema = z
  .object({
    protagonistName: z.string().trim().min(2).max(60).optional(),
    locale: LocaleCodeSchema.optional(),
    introCompleted: z.boolean().optional(),
  })
  .strict();
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequestSchema>;

export const AuthenticatedProfileSchema = z.object({
  protagonistName: z.string().min(2).max(60),
  locale: LocaleCodeSchema,
  introCompleted: z.boolean(),
});

export const AuthenticatedUserSchema = z.object({
  id: z.string().uuid(),
  username: z.string().min(3).max(32),
  email: z.string().email().nullable().optional(),
  role: UserRoleSchema,
  mfaEnabled: z.boolean(),
  mfaVerified: z.boolean(),
  recoveryEmailVerified: z.boolean(),
  authProviders: z.array(AuthProviderSchema).default(['password']),
  hasPassword: z.boolean().default(true),
  profile: AuthenticatedProfileSchema,
});
export type AuthenticatedUser = z.infer<typeof AuthenticatedUserSchema>;

export const AuthSessionResponseSchema = z.object({
  user: AuthenticatedUserSchema,
  csrfToken: z.string().min(32),
});
export type AuthSessionResponse = z.infer<typeof AuthSessionResponseSchema>;

export const GoogleAuthUrlResponseSchema = z.object({
  configured: z.boolean(),
  url: z.string().url().nullable(),
});
export type GoogleAuthUrlResponse = z.infer<typeof GoogleAuthUrlResponseSchema>;

export const AuthCapabilitiesResponseSchema = z.object({
  googleOAuthConfigured: z.boolean(),
  mailConfigured: z.boolean(),
  mailMode: z.enum(['configured', 'dev-preview', 'unconfigured']),
  registrationsAllowed: z.boolean(),
});
export type AuthCapabilitiesResponse = z.infer<typeof AuthCapabilitiesResponseSchema>;

export const MfaSetupResponseSchema = z.object({
  otpauthUri: z.string().startsWith('otpauth://totp/'),
  manualSecret: z.string().min(16),
  recoveryCodes: z.array(z.string().min(8)).length(8),
});
export type MfaSetupResponse = z.infer<typeof MfaSetupResponseSchema>;

export const GenericActionResponseSchema = z.object({
  ok: z.literal(true),
  message: z.string().min(1),
  devPreviewToken: z.string().min(32).max(128).optional(),
  devPreviewUrl: z.string().url().optional(),
});
export type GenericActionResponse = z.infer<typeof GenericActionResponseSchema>;

export const PlayerSettingsContractSchema = z.object({
  reducedMotion: z.boolean(),
  highContrast: z.boolean(),
  textScale: z.enum(['normal', 'large']),
  dioramaPalette: z.enum(['adventure', 'dusk', 'frost']),
  masterVolume: z.number().int().min(0).max(100),
  musicVolume: z.number().int().min(0).max(100),
  sfxVolume: z.number().int().min(0).max(100),
  updatedAt: z.string().datetime().optional(),
});
export type PlayerSettingsContract = z.infer<typeof PlayerSettingsContractSchema>;

export const UpdatePlayerSettingsRequestSchema = z
  .object({
    reducedMotion: z.boolean().optional(),
    highContrast: z.boolean().optional(),
    textScale: z.enum(['normal', 'large']).optional(),
    dioramaPalette: z.enum(['adventure', 'dusk', 'frost']).optional(),
    masterVolume: z.number().int().min(0).max(100).optional(),
    musicVolume: z.number().int().min(0).max(100).optional(),
    sfxVolume: z.number().int().min(0).max(100).optional(),
  })
  .strict();
export type UpdatePlayerSettingsRequest = z.infer<
  typeof UpdatePlayerSettingsRequestSchema
>;

export const PlayerSettingsResponseSchema = z.object({
  settings: PlayerSettingsContractSchema,
});
export type PlayerSettingsResponse = z.infer<typeof PlayerSettingsResponseSchema>;

export const AdminGuardResponseSchema = z.object({
  ok: z.literal(true),
  actorId: z.string().uuid(),
  role: z.enum(['analyst', 'support', 'editor', 'admin']),
  mfaVerified: z.literal(true),
  checkedAtUtc: z.string().datetime(),
});
export type AdminGuardResponse = z.infer<typeof AdminGuardResponseSchema>;

// --- E11: Synchronized SaveGame, Revisions & Optimistic Concurrency Contracts ---

export const IdempotencyKeySchema = z
  .string()
  .trim()
  .min(8)
  .max(128)
  .regex(/^[a-zA-Z0-9._:-]+$/, 'Invalid idempotency key format.');

export const CreateSaveRequestSchema = z
  .object({
    slotNumber: SaveSlotNumberSchema,
    schemaVersion: z.number().int().min(1).max(2).default(2),
    contentVersion: z.string().min(1).max(32),
    payload: SaveGamePayloadSchema,
    idempotencyKey: IdempotencyKeySchema.optional(),
  })
  .strict();
export type CreateSaveRequest = z.infer<typeof CreateSaveRequestSchema>;

export const UpdateSaveRequestSchema = z
  .object({
    expectedRevision: z.number().int().nonnegative(),
    schemaVersion: z.number().int().min(1).max(2).default(2),
    contentVersion: z.string().min(1).max(32),
    payload: SaveGamePayloadSchema,
    idempotencyKey: IdempotencyKeySchema.optional(),
  })
  .strict();
export type UpdateSaveRequest = z.infer<typeof UpdateSaveRequestSchema>;

export const SaveListResponseSchema = z.object({
  saves: z.array(SaveGameContractSchema).max(3),
});
export type SaveListResponse = z.infer<typeof SaveListResponseSchema>;

export const SaveRevisionRecordSchema = z.object({
  id: z.string().uuid(),
  saveGameId: z.string().uuid(),
  revision: z.number().int().nonnegative(),
  schemaVersion: z.number().int().positive(),
  contentVersion: z.string().min(1).max(32),
  payload: SaveGamePayloadSchema,
  createdAt: z.string().datetime(),
});
export type SaveRevisionRecord = z.infer<typeof SaveRevisionRecordSchema>;

export const SaveRevisionsResponseSchema = z.object({
  saveId: z.string().uuid(),
  revisions: z.array(SaveRevisionRecordSchema),
});
export type SaveRevisionsResponse = z.infer<typeof SaveRevisionsResponseSchema>;

export const SaveConflictResponseSchema = z.object({
  code: z.literal('SAVE_CONFLICT'),
  message: z.string().min(1),
  requestId: z.string().min(1),
  serverSave: SaveGameContractSchema,
});
export type SaveConflictResponse = z.infer<typeof SaveConflictResponseSchema>;

// --- E12: Initial Telemetry, Deduplication & Daily Aggregates Contracts ---

export const SERVER_ONLY_EVENT_TYPES = ['session_started', 'save_synced'] as const;

export const ClientReportableEventTypeSchema = z.enum([
  'session_ended',
  'intro_completed',
  'character_created',
  'quest_completed',
  'region_entered',
  'agent_recruited',
  'agent_evolved',
  'encounter_completed',
  'minigame_completed',
  'training_completed',
  'client_error',
]);
export type ClientReportableEventType = z.infer<typeof ClientReportableEventTypeSchema>;
export type GameEventType = z.infer<typeof GameEventTypeSchema>;
export type GameEventSource = z.infer<typeof GameEventSourceSchema>;

export const TELEMETRY_MAX_BATCH_SIZE = 50;
export const TELEMETRY_MAX_PAYLOAD_KEYS = 12;
export const TELEMETRY_MAX_STRING_VALUE_LEN = 120;

export const TelemetryPayloadValueSchema = z.union([
  z.string().max(TELEMETRY_MAX_STRING_VALUE_LEN),
  z.number().finite(),
  z.boolean(),
]);
export type TelemetryPayloadValue = z.infer<typeof TelemetryPayloadValueSchema>;

export const ClientGameEventInputSchema = z
  .object({
    uuid: z.string().uuid(),
    eventType: ClientReportableEventTypeSchema,
    schemaVersion: z.number().int().min(1).max(10).default(1),
    gameVersion: z.string().trim().min(1).max(32),
    locale: LocaleCodeSchema,
    sessionId: z.string().uuid().optional(),
    activeSeconds: z.number().int().min(0).max(86400).optional(),
    payload: z.record(z.string().min(1).max(48), TelemetryPayloadValueSchema).default({}),
  })
  .strict();
export type ClientGameEventInput = z.infer<typeof ClientGameEventInputSchema>;

export const EventBatchRequestSchema = z
  .object({
    consentGranted: z.literal(true),
    events: z.array(ClientGameEventInputSchema).min(1).max(TELEMETRY_MAX_BATCH_SIZE),
  })
  .strict();
export type EventBatchRequest = z.infer<typeof EventBatchRequestSchema>;

export const EventBatchResponseSchema = z.object({
  accepted: z.number().int().nonnegative(),
  deduplicated: z.number().int().nonnegative(),
  rejected: z.number().int().nonnegative(),
  serverTimestampUtc: z.string().datetime(),
});
export type EventBatchResponse = z.infer<typeof EventBatchResponseSchema>;

const IsoDateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must use YYYY-MM-DD format.');

export const TelemetryDailyQuerySchema = z
  .object({
    from: IsoDateStringSchema.optional(),
    to: IsoDateStringSchema.optional(),
    locale: LocaleCodeSchema.optional(),
    gameVersion: z.string().trim().min(1).max(32).optional(),
    source: GameEventSourceSchema.optional(),
  })
  .strict();
export type TelemetryDailyQuery = z.infer<typeof TelemetryDailyQuerySchema>;

export const DailyMetricRowSchema = z.object({
  metricDate: IsoDateStringSchema,
  locale: LocaleCodeSchema,
  gameVersion: z.string().min(1).max(32),
  registeredPlayers: z.number().int().nonnegative(),
  activePlayers: z.number().int().nonnegative(),
  savedGames: z.number().int().nonnegative(),
  clientErrors: z.number().int().nonnegative(),
  serverVerifiedEvents: z.number().int().nonnegative(),
  clientReportedEvents: z.number().int().nonnegative(),
  completedSessions: z.number().int().nonnegative(),
  totalActiveSeconds: z.number().int().nonnegative(),
  updatedAt: z.string().datetime(),
});
export type DailyMetricRow = z.infer<typeof DailyMetricRowSchema>;

export const DailyEventBreakdownSchema = z.object({
  metricDate: IsoDateStringSchema,
  locale: LocaleCodeSchema,
  gameVersion: z.string().min(1).max(32),
  eventType: GameEventTypeSchema,
  source: GameEventSourceSchema,
  eventCount: z.number().int().nonnegative(),
});
export type DailyEventBreakdown = z.infer<typeof DailyEventBreakdownSchema>;

export const TelemetryDailyResponseSchema = z.object({
  generatedAtUtc: z.string().datetime(),
  activePlayerDefinition: z.literal(
    'distinct_pseudo_players_with_server_verified_activity'
  ),
  retentionPolicy: z.object({
    rawEventsDays: z.number().int().positive(),
    dailyAggregatesMonths: z.number().int().positive(),
  }),
  totals: z.object({
    registeredPlayers: z.number().int().nonnegative(),
    activePlayers: z.number().int().nonnegative(),
    savedGames: z.number().int().nonnegative(),
    clientErrors: z.number().int().nonnegative(),
    serverVerifiedEvents: z.number().int().nonnegative(),
    clientReportedEvents: z.number().int().nonnegative(),
    completedSessions: z.number().int().nonnegative(),
    totalActiveSeconds: z.number().int().nonnegative(),
  }),
  dailyMetrics: z.array(DailyMetricRowSchema),
  eventBreakdown: z.array(DailyEventBreakdownSchema),
});
export type TelemetryDailyResponse = z.infer<typeof TelemetryDailyResponseSchema>;

// --- E13: Real Admin Panel, Server RBAC, Accounts Support & Audit Contracts ---

export const AdminStaffRoleSchema = z.enum(['analyst', 'support', 'editor', 'admin']);
export type AdminStaffRole = z.infer<typeof AdminStaffRoleSchema>;

export const AdminMetricsQuerySchema = TelemetryDailyQuerySchema;
export type AdminMetricsQuery = z.infer<typeof AdminMetricsQuerySchema>;

export const AdminMetricsExportQuerySchema = TelemetryDailyQuerySchema.extend({
  format: z.enum(['csv', 'json']).default('csv'),
}).strict();
export type AdminMetricsExportQuery = z.infer<typeof AdminMetricsExportQuerySchema>;

export const AdminTerritoryProgressRowSchema = z.object({
  regionId: z.string().min(1).max(64),
  saveCount: z.number().int().nonnegative(),
  distinctAccounts: z.number().int().nonnegative(),
  introCompletedSaves: z.number().int().nonnegative(),
});
export type AdminTerritoryProgressRow = z.infer<typeof AdminTerritoryProgressRowSchema>;

export const AdminAgentUsageRowSchema = z.object({
  agentId: PrimaryAgentIdSchema,
  displayName: z.string().min(1).max(40),
  domainKey: z.string().min(1).max(60),
  activeSaveCount: z.number().int().nonnegative(),
  recruitedEvents: z.number().int().nonnegative(),
  evolvedEvents: z.number().int().nonnegative(),
  workshopEvents: z.number().int().nonnegative(),
});
export type AdminAgentUsageRow = z.infer<typeof AdminAgentUsageRowSchema>;

export const AdminMetricsOverviewResponseSchema = z.object({
  generatedAtUtc: z.string().datetime(),
  actorRole: AdminStaffRoleSchema,
  activePlayerDefinition: z.literal(
    'distinct_pseudo_players_with_server_verified_activity'
  ),
  retentionPolicy: z.object({
    rawEventsDays: z.number().int().positive(),
    dailyAggregatesMonths: z.number().int().positive(),
  }),
  platformTotals: z.object({
    totalRegisteredAccounts: z.number().int().nonnegative(),
    activeAccounts: z.number().int().nonnegative(),
    totalSavedGames: z.number().int().nonnegative(),
    mfaEnabledStaff: z.number().int().nonnegative(),
  }),
  telemetryTotals: z.object({
    registeredPlayers: z.number().int().nonnegative(),
    activePlayers: z.number().int().nonnegative(),
    savedGames: z.number().int().nonnegative(),
    clientErrors: z.number().int().nonnegative(),
    serverVerifiedEvents: z.number().int().nonnegative(),
    clientReportedEvents: z.number().int().nonnegative(),
    completedSessions: z.number().int().nonnegative(),
    totalActiveSeconds: z.number().int().nonnegative(),
  }),
  availableVersions: z.array(z.string().min(1).max(32)),
  dailyMetrics: z.array(DailyMetricRowSchema),
  eventBreakdown: z.array(DailyEventBreakdownSchema),
  territoryProgress: z.array(AdminTerritoryProgressRowSchema),
  agentUsage: z.array(AdminAgentUsageRowSchema),
});
export type AdminMetricsOverviewResponse = z.infer<
  typeof AdminMetricsOverviewResponseSchema
>;

export const AdminAuditLogsQuerySchema = z
  .object({
    action: z.string().trim().min(1).max(64).optional(),
    actorRole: AdminStaffRoleSchema.optional(),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    offset: z.coerce.number().int().min(0).max(5000).default(0),
  })
  .strict();
export type AdminAuditLogsQuery = z.infer<typeof AdminAuditLogsQuerySchema>;

export const AdminAuditLogEntrySchema = z.object({
  id: z.string().uuid(),
  actorUserId: z.string().uuid().nullable(),
  actorUsername: z.string().min(1).max(32).nullable(),
  actorRole: AdminStaffRoleSchema,
  action: z.string().min(1).max(80),
  targetResource: z.string().min(1).max(120),
  metadata: z.record(z.string(), z.unknown()),
  createdAtUtc: z.string().datetime(),
});
export type AdminAuditLogEntry = z.infer<typeof AdminAuditLogEntrySchema>;

export const AdminAuditLogsResponseSchema = z.object({
  generatedAtUtc: z.string().datetime(),
  totalCount: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
  entries: z.array(AdminAuditLogEntrySchema),
});
export type AdminAuditLogsResponse = z.infer<typeof AdminAuditLogsResponseSchema>;

export const AdminAccountsQuerySchema = z
  .object({
    search: z.string().trim().max(48).optional(),
    role: UserRoleSchema.optional(),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    offset: z.coerce.number().int().min(0).max(5000).default(0),
  })
  .strict();
export type AdminAccountsQuery = z.infer<typeof AdminAccountsQuerySchema>;

/**
 * Sanitized administrative account summary.
 * Deliberately excludes password hashes, recovery emails, TOTP secrets, and recovery codes.
 */
export const AdminAccountSummarySchema = z.object({
  id: z.string().uuid(),
  username: z.string().min(3).max(32),
  role: UserRoleSchema,
  isActive: z.boolean(),
  mfaEnabled: z.boolean(),
  recoveryEmailVerified: z.boolean(),
  locale: LocaleCodeSchema,
  saveSlotCount: z.number().int().min(0).max(3),
  createdAtUtc: z.string().datetime(),
  updatedAtUtc: z.string().datetime(),
});
export type AdminAccountSummary = z.infer<typeof AdminAccountSummarySchema>;

export const AdminAccountsResponseSchema = z.object({
  generatedAtUtc: z.string().datetime(),
  totalCount: z.number().int().nonnegative(),
  limit: z.number().int().positive(),
  offset: z.number().int().nonnegative(),
  accounts: z.array(AdminAccountSummarySchema),
});
export type AdminAccountsResponse = z.infer<typeof AdminAccountsResponseSchema>;

export const AdminUpdateAccountRoleRequestSchema = z
  .object({
    role: UserRoleSchema,
    reason: z.string().trim().min(8).max(200),
  })
  .strict();
export type AdminUpdateAccountRoleRequest = z.infer<
  typeof AdminUpdateAccountRoleRequestSchema
>;

export const AdminUpdateAccountStatusRequestSchema = z
  .object({
    isActive: z.boolean(),
    reason: z.string().trim().min(8).max(200),
  })
  .strict();
export type AdminUpdateAccountStatusRequest = z.infer<
  typeof AdminUpdateAccountStatusRequestSchema
>;

export const AdminAccountMutationResponseSchema = z.object({
  ok: z.literal(true),
  account: AdminAccountSummarySchema,
  sessionsRevoked: z.number().int().nonnegative(),
});
export type AdminAccountMutationResponse = z.infer<
  typeof AdminAccountMutationResponseSchema
>;

export const AdminContentOverviewResponseSchema = z.object({
  generatedAtUtc: z.string().datetime(),
  canonicalAgents: z.array(CanonicalAgentSchema).length(7),
  supportedLocales: z.array(LocaleCodeSchema).length(5),
  contentVersions: z.array(
    z.object({
      contentVersion: z.string().min(1).max(32),
      saveCount: z.number().int().nonnegative(),
    })
  ),
  localeDistribution: z.array(
    z.object({
      locale: LocaleCodeSchema,
      profileCount: z.number().int().nonnegative(),
    })
  ),
});
export type AdminContentOverviewResponse = z.infer<
  typeof AdminContentOverviewResponseSchema
>;

// --- E28: Admin Procedural World Generator & Map Blueprint Contracts ---

export const WorldTopologyKindSchema = z.enum([
  'organic_archipelago',
  'elongated_valley',
  'crescent_bay',
  'twin_peninsula',
  'terraced_highlands',
  'canyon_corridor',
]);
export type WorldTopologyKind = z.infer<typeof WorldTopologyKindSchema>;

export const WorldSizeTierSchema = z.enum(['compact', 'standard', 'large', 'expansive']);
export type WorldSizeTier = z.infer<typeof WorldSizeTierSchema>;

export const WorldBiomeKindSchema = z.enum([
  'breeze_plaza',
  'vector_peaks',
  'glacial_valley',
  'thermo_forge',
  'synaptic_isle',
  'fractal_garden',
  'silence_citadel',
]);
export type WorldBiomeKind = z.infer<typeof WorldBiomeKindSchema>;

export const WorldElevationProfileSchema = z.enum([
  'gentle_rolling',
  'stepped_plateaus',
  'ridge_and_basin',
  'highland_amphitheater',
]);
export type WorldElevationProfile = z.infer<typeof WorldElevationProfileSchema>;

export const WorldRiverModeSchema = z.enum([
  'none',
  'meandering_stream',
  'twin_forks',
  'central_pond_outlet',
]);
export type WorldRiverMode = z.infer<typeof WorldRiverModeSchema>;

export const WorldFenceStyleSchema = z.enum([
  'none',
  'wood_pasture',
  'stone_low_wall',
  'mixed',
]);
export type WorldFenceStyle = z.infer<typeof WorldFenceStyleSchema>;

export const WorldTreeDensitySchema = z.enum(['sparse', 'balanced', 'lush']);
export type WorldTreeDensity = z.infer<typeof WorldTreeDensitySchema>;

export const WorldPathStyleSchema = z.enum(['dirt', 'cobble', 'curbed', 'mossy_cobble']);
export type WorldPathStyle = z.infer<typeof WorldPathStyleSchema>;

export const WorldHouseVarietySchema = z.enum(['classic', 'mixed', 'highland']);
export type WorldHouseVariety = z.infer<typeof WorldHouseVarietySchema>;

export const WorldVillagePropsDensitySchema = z.enum(['minimal', 'cozy', 'bustling']);
export type WorldVillagePropsDensity = z.infer<typeof WorldVillagePropsDensitySchema>;

export const WorldRockDensitySchema = z.enum(['sparse', 'balanced', 'abundant']);
export type WorldRockDensity = z.infer<typeof WorldRockDensitySchema>;

export const WorldMapIdSchema = z
  .string()
  .trim()
  .min(3)
  .max(64)
  .regex(
    /^[a-z0-9_]+$/,
    'Map ID must contain lowercase letters, numbers, and underscores.'
  );

export const WorldReliefStampModeSchema = z.enum(['raise', 'lower', 'smooth', 'flatten']);
export type WorldReliefStampMode = z.infer<typeof WorldReliefStampModeSchema>;

export const WorldReliefStampSchema = z
  .object({
    x: z.number().min(-240).max(240),
    z: z.number().min(-240).max(240),
    radius: z.number().min(1.5).max(24),
    delta: z.number().min(-3.5).max(3.5),
    mode: WorldReliefStampModeSchema,
    targetHeight: z.number().min(-4).max(14).optional(),
  })
  .strict();
export type WorldReliefStamp = z.infer<typeof WorldReliefStampSchema>;

const WorldHexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a 6-digit hex code');

export const WorldCustomPaletteSchema = z
  .object({
    presetId: z.string().trim().min(1).max(40).optional(),
    wallHex: WorldHexColorSchema.optional(),
    zocaloHex: WorldHexColorSchema.optional(),
    roofHex: WorldHexColorSchema.optional(),
    timberHex: WorldHexColorSchema.optional(),
    stoneHex: WorldHexColorSchema.optional(),
    foliagePrimaryHex: WorldHexColorSchema.optional(),
    foliageSecondaryHex: WorldHexColorSchema.optional(),
    waterHex: WorldHexColorSchema.optional(),
  })
  .strict();
export type WorldCustomPalette = z.infer<typeof WorldCustomPaletteSchema>;

export const WorldInteriorArchetypeSchema = z.enum([
  'home',
  'laboratory',
  'workshop',
  'shop',
  'library',
]);
export type WorldInteriorArchetype = z.infer<typeof WorldInteriorArchetypeSchema>;

export const WorldInteriorHeadboardOverrideSchema = z.enum([
  'auto',
  'arched_crest',
  'paneled_crown',
  'spindle_frame',
]);
export type WorldInteriorHeadboardOverride = z.infer<
  typeof WorldInteriorHeadboardOverrideSchema
>;

export const WorldInteriorHearthStorageOverrideSchema = z.enum([
  'auto',
  'woven_basket',
  'timber_rack',
]);
export type WorldInteriorHearthStorageOverride = z.infer<
  typeof WorldInteriorHearthStorageOverrideSchema
>;

export const WorldInteriorBookcaseCurioOverrideSchema = z.enum([
  'auto',
  'armillary_hourglass',
  'crystals_scrolls',
  'alchemical_vessels',
]);
export type WorldInteriorBookcaseCurioOverride = z.infer<
  typeof WorldInteriorBookcaseCurioOverrideSchema
>;

export const WorldInteriorTableCenterpieceOverrideSchema = z.enum([
  'auto',
  'daisy_vase',
  'lantern_books',
  'ceramic_tea',
]);
export type WorldInteriorTableCenterpieceOverride = z.infer<
  typeof WorldInteriorTableCenterpieceOverrideSchema
>;

export const WorldInteriorRugMotifOverrideSchema = z.enum([
  'auto',
  'nested_diamond',
  'compass_medallion',
  'stepped_border',
]);
export type WorldInteriorRugMotifOverride = z.infer<
  typeof WorldInteriorRugMotifOverrideSchema
>;

export const WorldInteriorToggleOverrideSchema = z.enum(['auto', 'on', 'off']);
export type WorldInteriorToggleOverride = z.infer<
  typeof WorldInteriorToggleOverrideSchema
>;

export const WorldInteriorModuleOverridesSchema = z
  .object({
    headboardStyle: WorldInteriorHeadboardOverrideSchema.default('auto'),
    hearthStorageStyle: WorldInteriorHearthStorageOverrideSchema.default('auto'),
    bookcaseCurioSet: WorldInteriorBookcaseCurioOverrideSchema.default('auto'),
    tableCenterpiece: WorldInteriorTableCenterpieceOverrideSchema.default('auto'),
    rugMotifVariant: WorldInteriorRugMotifOverrideSchema.default('auto'),
    hasMacrameHangingPlant: WorldInteriorToggleOverrideSchema.default('auto'),
    hasMantelRunner: WorldInteriorToggleOverrideSchema.default('auto'),
    hasBookcaseBanner: WorldInteriorToggleOverrideSchema.default('auto'),
    hasCushionedChairs: WorldInteriorToggleOverrideSchema.default('auto'),
  })
  .strict();
export type WorldInteriorModuleOverrides = z.infer<
  typeof WorldInteriorModuleOverridesSchema
>;

const DEFAULT_INTERIOR_MODULES_FALLBACK: WorldInteriorModuleOverrides = {
  headboardStyle: 'auto',
  hearthStorageStyle: 'auto',
  bookcaseCurioSet: 'auto',
  tableCenterpiece: 'auto',
  rugMotifVariant: 'auto',
  hasMacrameHangingPlant: 'auto',
  hasMantelRunner: 'auto',
  hasBookcaseBanner: 'auto',
  hasCushionedChairs: 'auto',
};

export const WorldInteriorKitSchema = z
  .object({
    archetype: WorldInteriorArchetypeSchema.default('home'),
    seed: z.number().int().min(1).max(99_999).default(101),
    followBiome: z.boolean().default(true),
    modules: WorldInteriorModuleOverridesSchema.default(
      DEFAULT_INTERIOR_MODULES_FALLBACK
    ),
  })
  .strict();
export type WorldInteriorKit = z.infer<typeof WorldInteriorKitSchema>;

export const WorldMapBlueprintSchema = z
  .object({
    id: WorldMapIdSchema,
    targetZoneId: WorldMapIdSchema.nullable().default(null),
    name: z.string().trim().min(2).max(80),
    seed: z.number().int().min(1).max(999_999_999),
    biome: WorldBiomeKindSchema,
    topology: WorldTopologyKindSchema,
    sizeTier: WorldSizeTierSchema,
    elevation: z
      .object({
        profile: WorldElevationProfileSchema,
        amplitude: z.number().min(0.4).max(5.5),
        terraceLevels: z.number().int().min(1).max(4),
      })
      .strict(),
    river: z
      .object({
        mode: WorldRiverModeSchema,
        width: z.number().min(1.8).max(4.2),
        bridges: z.number().int().min(1).max(2),
        waterfall: z.boolean(),
      })
      .strict(),
    paths: z
      .object({
        style: WorldPathStyleSchema.default('cobble'),
        width: z.number().min(1.0).max(2.4).default(1.45),
      })
      .strict()
      .default({ style: 'cobble', width: 1.45 }),
    assets: z
      .object({
        housesCount: z.number().int().min(0).max(12),
        houseVariety: WorldHouseVarietySchema.default('mixed'),
        includeWorkshop: z.boolean(),
        villageProps: WorldVillagePropsDensitySchema.default('cozy'),
        treeDensity: WorldTreeDensitySchema,
        rockDensity: WorldRockDensitySchema.default('balanced'),
        fenceStyle: WorldFenceStyleSchema,
        fenceEnclosures: z.number().int().min(0).max(4),
        animals: z
          .object({
            cows: z.number().int().min(0).max(10),
            sheep: z.number().int().min(0).max(12),
            chickens: z.number().int().min(0).max(14),
          })
          .strict(),
      })
      .strict(),
    reliefStamps: z.array(WorldReliefStampSchema).max(64).default([]),
    customPalette: WorldCustomPaletteSchema.nullable().default(null),
    interiorKit: WorldInteriorKitSchema.nullable().default(null),
  })
  .strict();
export type WorldMapBlueprint = z.infer<typeof WorldMapBlueprintSchema>;

export const AdminWorldMapRecordSchema = z.object({
  mapId: WorldMapIdSchema,
  targetZoneId: WorldMapIdSchema.nullable(),
  blueprint: WorldMapBlueprintSchema,
  revision: z.number().int().positive(),
  updatedByUserId: z.string().uuid().nullable(),
  updatedAt: z.string().datetime(),
});
export type AdminWorldMapRecord = z.infer<typeof AdminWorldMapRecordSchema>;

export const PublicWorldMapsResponseSchema = z.object({
  generatedAtUtc: z.string().datetime(),
  maps: z.array(AdminWorldMapRecordSchema),
});
export type PublicWorldMapsResponse = z.infer<typeof PublicWorldMapsResponseSchema>;

export const AdminUpsertWorldMapRequestSchema = z
  .object({
    blueprint: WorldMapBlueprintSchema,
    reason: z.string().trim().min(4).max(200).default('Admin world blueprint update'),
  })
  .strict();
export type AdminUpsertWorldMapRequest = z.infer<typeof AdminUpsertWorldMapRequestSchema>;

export const AdminUpsertWorldMapResponseSchema = z.object({
  ok: z.literal(true),
  record: AdminWorldMapRecordSchema,
});
export type AdminUpsertWorldMapResponse = z.infer<
  typeof AdminUpsertWorldMapResponseSchema
>;

// ============================================================================
// Admin NPC Studio & Persistent Narrative NPCs (Migration 007)
// ============================================================================

export const CustomNpcIdSchema = z
  .string()
  .trim()
  .min(3)
  .max(64)
  .regex(/^[a-z0-9][a-z0-9_-]{2,63}$/, 'Invalid NPC identifier');

export const CustomNpcHairStyleSchema = z.enum([
  'bun',
  'bob',
  'short_silver_crop',
  'braid',
  'spiky',
]);

export const CustomNpcOutfitStyleSchema = z.enum([
  'artisan_tunic',
  'cardigan_blouse',
  'coat',
  'vest',
]);

export const CustomNpcEyewearStyleSchema = z.enum([
  'none',
  'half_rim_glasses',
  'round_glasses',
]);

export const CustomNpcEarringStyleSchema = z.enum(['none', 'gold_hoops', 'studs']);

export const CustomNpcPropKindSchema = z.enum([
  'none',
  'lantern_charm',
  'archivist_tablet',
]);

export const CustomNpcPersonalitySchema = z.enum([
  'warm_artisan',
  'wise_scholar',
  'energetic_scout',
  'calm_guardian',
]);

export const CustomNpcStoryChapterSchema = z.enum([
  'prologo',
  'acto_1_costa',
  'acto_2_bosques',
  'acto_3_cumbres',
  'acto_4_nucleo',
  'secundaria',
]);
export type CustomNpcStoryChapter = z.infer<typeof CustomNpcStoryChapterSchema>;

export const CustomNpcDialogueChoiceSchema = z
  .object({
    id: z.string().trim().min(1).max(48),
    label: z.string().trim().min(1).max(120),
    reply: z.string().trim().min(1).max(420),
    setFlag: z
      .string()
      .trim()
      .regex(/^[a-z0-9_]{3,64}$/)
      .optional(),
  })
  .strict();
export type CustomNpcDialogueChoice = z.infer<typeof CustomNpcDialogueChoiceSchema>;

export const ModularAvatarAppearanceSchema = z
  .object({
    hairstyle: z.string().trim().min(1).max(40),
    hairColor: z.string().trim().min(1).max(40),
    faceShape: z.enum(['oval', 'heart', 'square', 'round', 'angular']).optional(),
    eyebrowStyle: z.string().trim().min(1).max(40),
    facialFeature: z.string().trim().min(1).max(40),
    eyeColor: z.string().trim().min(1).max(40),
    skinTone: z.string().trim().min(1).max(40),
    outfit: z.string().trim().min(1).max(40),
    outfitColor: z.string().trim().min(1).max(40),
    outfitPattern: z.string().trim().min(1).max(40),
    pantsColor: z.string().trim().min(1).max(40),
    backGear: z.string().trim().min(1).max(40),
    footwear: z.string().trim().min(1).max(40),
    accessory: z.string().trim().min(1).max(40),
    accessoryColor: z.string().trim().min(1).max(40),
    materialFinish: z.string().trim().min(1).max(40),
    bodyHeight: z.number().min(0.8).max(1.24).default(1.0),
    bodyBuild: z.number().min(0.78).max(1.28).default(1.0),
    bodySilhouette: z.enum(['standard', 'slender', 'athletic']).optional(),
  })
  .strict();
export type ModularAvatarAppearanceContract = z.infer<
  typeof ModularAvatarAppearanceSchema
>;

export const CustomNpcPaletteSchema = z
  .object({
    skinHex: WorldHexColorSchema,
    hairHex: WorldHexColorSchema,
    hairHighlightHex: WorldHexColorSchema.optional(),
    tunicHex: WorldHexColorSchema,
    accentHex: WorldHexColorSchema,
    trimHex: WorldHexColorSchema,
    bootHex: WorldHexColorSchema,
    hairStyle: CustomNpcHairStyleSchema,
    outfitStyle: CustomNpcOutfitStyleSchema,
    eyewear: CustomNpcEyewearStyleSchema,
    earrings: CustomNpcEarringStyleSchema,
    propKind: CustomNpcPropKindSchema,
    bodyScale: z
      .object({
        height: z.number().min(0.8).max(1.24),
        width: z.number().min(0.78).max(1.28),
      })
      .strict(),
    modularAppearance: ModularAvatarAppearanceSchema.optional(),
  })
  .strict();
export type CustomNpcPalette = z.infer<typeof CustomNpcPaletteSchema>;

export const CustomNpcDefinitionSchema = z
  .object({
    schemaVersion: z.literal(1).default(1),
    id: CustomNpcIdSchema,
    name: z.string().trim().min(1).max(60),
    role: z.string().trim().min(1).max(80),
    bio: z.string().trim().max(400).default(''),
    personality: CustomNpcPersonalitySchema,
    traits: z.array(z.string().trim().min(1).max(32)).max(6).default([]),
    storyChapter: CustomNpcStoryChapterSchema.default('prologo'),
    zoneId: WorldMapIdSchema,
    position: z.tuple([z.number().min(-40).max(40), z.number().min(-40).max(40)]),
    yawDegrees: z.number().min(-180).max(180).default(0),
    palette: CustomNpcPaletteSchema,
    dialogue: z
      .object({
        greeting: z.string().trim().min(1).max(420),
        choices: z.array(CustomNpcDialogueChoiceSchema).max(3).default([]),
        setFlagOnTalk: z
          .string()
          .trim()
          .regex(/^[a-z0-9_]{3,64}$/)
          .optional(),
      })
      .strict(),
    isCanonicalOverride: z.boolean().default(false),
  })
  .strict();
export type CustomNpcDefinition = z.infer<typeof CustomNpcDefinitionSchema>;

export const AdminNpcRecordSchema = z.object({
  npcId: CustomNpcIdSchema,
  zoneId: WorldMapIdSchema,
  storyChapter: CustomNpcStoryChapterSchema,
  definition: CustomNpcDefinitionSchema,
  revision: z.number().int().positive(),
  updatedByUserId: z.string().uuid().nullable(),
  updatedAt: z.string().datetime(),
});
export type AdminNpcRecord = z.infer<typeof AdminNpcRecordSchema>;

export const PublicNpcsResponseSchema = z.object({
  generatedAtUtc: z.string().datetime(),
  npcs: z.array(AdminNpcRecordSchema),
});
export type PublicNpcsResponse = z.infer<typeof PublicNpcsResponseSchema>;

export const AdminUpsertNpcRequestSchema = z
  .object({
    definition: CustomNpcDefinitionSchema,
    reason: z.string().trim().min(4).max(200).default('Admin NPC studio update'),
  })
  .strict();
export type AdminUpsertNpcRequest = z.infer<typeof AdminUpsertNpcRequestSchema>;

export const AdminUpsertNpcResponseSchema = z.object({
  ok: z.literal(true),
  record: AdminNpcRecordSchema,
});
export type AdminUpsertNpcResponse = z.infer<typeof AdminUpsertNpcResponseSchema>;

// ============================================================================
// Persistent Admin System Settings (Migration 008)
// ============================================================================

export const AdminSystemSettingsPayloadSchema = z
  .object({
    defaultDioramaPalette: z.enum(['adventure', 'dusk', 'frost']).default('adventure'),
    allowNewRegistrations: z.boolean().default(true),
    worldAnnouncement: z.string().trim().max(240).default(''),
    defaultWorldWeather: z.enum(['sunny', 'cloudy', 'rainy', 'misty']).default('sunny'),
  })
  .strict();
export type AdminSystemSettingsPayload = z.infer<typeof AdminSystemSettingsPayloadSchema>;

export const AdminSystemSettingsRecordSchema = z.object({
  settingKey: z.literal('global_world_config'),
  value: AdminSystemSettingsPayloadSchema,
  revision: z.number().int().positive(),
  updatedByUserId: z.string().uuid().nullable(),
  updatedAt: z.string().datetime(),
});
export type AdminSystemSettingsRecord = z.infer<typeof AdminSystemSettingsRecordSchema>;

export const PublicWorldSettingsResponseSchema = z.object({
  generatedAtUtc: z.string().datetime(),
  settings: AdminSystemSettingsRecordSchema,
});
export type PublicWorldSettingsResponse = z.infer<
  typeof PublicWorldSettingsResponseSchema
>;

export const AdminUpsertSettingsRequestSchema = z
  .object({
    settings: AdminSystemSettingsPayloadSchema,
    reason: z.string().trim().min(4).max(200).default('Admin system settings update'),
  })
  .strict();
export type AdminUpsertSettingsRequest = z.infer<typeof AdminUpsertSettingsRequestSchema>;

export const AdminUpsertSettingsResponseSchema = z.object({
  ok: z.literal(true),
  record: AdminSystemSettingsRecordSchema,
});
export type AdminUpsertSettingsResponse = z.infer<
  typeof AdminUpsertSettingsResponseSchema
>;
