-- Add O2i-Drone isolated Marketing Client Workspace + tailored starter Goals, Targets & Action Plan

INSERT IGNORE INTO dms_tenants (id, name, slug, brand_subtitle) VALUES
    (UUID_TO_BIN('22222222-2222-2222-2222-222222222206'), 'O2i-Drone', 'o2i-drone', 'Autonomous Drones & UAV AI');

INSERT IGNORE INTO strat_goals (id, tenant_id, title, pillar, description, owner_name, start_date, target_date, budget, priority, status) VALUES
    (UUID_TO_BIN('aaaa0000-0000-0000-0000-000000000601'), UUID_TO_BIN('22222222-2222-2222-2222-222222222206'),
     'Win Industrial, Surveillance & Defense Autonomous Drone Deployments', 'Revenue & Sales',
     'Generate qualified enterprise UAV prospects, send tailored drone fleet proposals, and publish technical case-study blogs.',
     'O2i-Drone Sales Desk', '2026-12-22', '2027-03-31', '$40,000', 'HIGH', 'ON_TRACK');

INSERT IGNORE INTO strat_goal_targets (id, goal_id, tenant_id, metric_name, target_value, current_value, unit, metric_source, deadline) VALUES
    (UUID_TO_BIN('bbbb0000-0000-0000-0000-000000000601'), UUID_TO_BIN('aaaa0000-0000-0000-0000-000000000601'), UUID_TO_BIN('22222222-2222-2222-2222-222222222206'),
     'Drone & UAV Prospects in CRM', 40, 0, 'Prospects', 'AUTO_CRM_TOTAL_LEADS', 'Q1 2027'),
    (UUID_TO_BIN('bbbb0000-0000-0000-0000-000000000602'), UUID_TO_BIN('aaaa0000-0000-0000-0000-000000000601'), UUID_TO_BIN('22222222-2222-2222-2222-222222222206'),
     'Enterprise HOT Drone Leads', 15, 0, 'HOT Leads', 'AUTO_CRM_HOT_LEADS', 'Q1 2027'),
    (UUID_TO_BIN('bbbb0000-0000-0000-0000-000000000603'), UUID_TO_BIN('aaaa0000-0000-0000-0000-000000000601'), UUID_TO_BIN('22222222-2222-2222-2222-222222222206'),
     'Drone Fleet Contracts Won', 6, 0, 'Contracts', 'AUTO_CRM_WON_DEALS', 'Q1 2027'),
    (UUID_TO_BIN('bbbb0000-0000-0000-0000-000000000604'), UUID_TO_BIN('aaaa0000-0000-0000-0000-000000000601'), UUID_TO_BIN('22222222-2222-2222-2222-222222222206'),
     'UAV Case Study & SEO Blogs Live', 12, 0, 'Blogs', 'AUTO_BLOGS_PUBLISHED', 'Q1 2027');

INSERT IGNORE INTO strat_action_plans (id, tenant_id, goal_id, title, stream, priority, lead_owner, raci_r, raci_a, raci_c, raci_i, status, start_date, target_date, budget, kpi, linked_module, steps_json) VALUES
    (UUID_TO_BIN('cccc0000-0000-0000-0000-000000000601'), UUID_TO_BIN('22222222-2222-2222-2222-222222222206'),
     UUID_TO_BIN('aaaa0000-0000-0000-0000-000000000601'),
     'O2i-Drone Enterprise Outreach, Live Flight Demo & Proposal Cadence', 'Proposals & Closing', 'HIGH', 'UAV Growth Lead',
     'Outreach Desk', 'VP Drone Systems', 'Flight Engineering', 'Leadership', 'IN_EXECUTION', '2026-12-22', '2027-03-31', '$15,000',
     '15 Qualified Drone Demos & 6 Deals Won', 'marketing.proposals',
     '[{"step":"Upload defense, infrastructure & agriculture decision-makers to Customer Lists","done":true,"dueDate":"2026-12-28","assignee":"Lead Ops"},{"step":"Generate turnkey Autonomous UAV & Drone Fleet Proposals","done":false,"dueDate":"2027-01-14","assignee":"Bid Desk"},{"step":"Launch LinkedIn DM Studio & Email outreach + publish UAV SEO blogs","done":false,"dueDate":"2027-01-30","assignee":"Growth Team"}]');
