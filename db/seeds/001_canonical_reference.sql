-- PERCEPTRON — Seed 001: Canonical Seven Primary Agents Reference Catalog (Stage E09)
-- Strictly idempotent; conforms to PLAN_MAESTRO_PERCEPTRON.md §11.
-- Never seeds default admin credentials or personal user accounts.

INSERT INTO canonical_agents (
  id,
  display_name,
  domain_key,
  initial_encounter_key,
  minigame_key,
  slot_order
)
VALUES
  ('nimbo', 'Nimbo', 'domain.information', 'encounter.crystal_path', 'minigame.data_rain', 1),
  ('pixel', 'Pixel', 'domain.perception', 'encounter.data_forest', 'minigame.lost_pattern', 2),
  ('vector', 'Vector', 'domain.action', 'encounter.vector_mountains', 'minigame.trajectory_lab', 3),
  ('crono', 'Crono', 'domain.memory_prediction', 'encounter.glacial_valley', 'minigame.next_instant', 4),
  ('lumo', 'Lumo', 'domain.energy_compute', 'encounter.thermodynamic_island', 'minigame.resource_balance', 5),
  ('nodo', 'Nodo', 'domain.reasoning', 'encounter.synaptic_island', 'minigame.logic_network', 6),
  ('prisma', 'Prisma', 'domain.learning', 'encounter.fractal_garden', 'minigame.error_descent', 7)
ON CONFLICT (id) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  domain_key = EXCLUDED.domain_key,
  initial_encounter_key = EXCLUDED.initial_encounter_key,
  minigame_key = EXCLUDED.minigame_key,
  slot_order = EXCLUDED.slot_order;
