-- Move existing platform email responses strictly to O2i - Defense - Health Care
-- and clear any leaked/duplicate inbox rows from all other workspaces.

DELETE FROM mkt_campaign_replies
 WHERE tenant_id IN (
     UUID_TO_BIN('22222222-2222-2222-2222-222222222201'),
     UUID_TO_BIN('22222222-2222-2222-2222-222222222202'),
     UUID_TO_BIN('22222222-2222-2222-2222-222222222203'),
     UUID_TO_BIN('22222222-2222-2222-2222-222222222204')
 );

-- Avoid unique key (tenant_id, message_id) conflict before moving Master rows into Defense-Healthcare
DELETE master_r
  FROM mkt_campaign_replies master_r
  JOIN mkt_campaign_replies dh_r
    ON dh_r.tenant_id = UUID_TO_BIN('22222222-2222-2222-2222-222222222205')
   AND master_r.message_id IS NOT NULL
   AND master_r.message_id = dh_r.message_id
 WHERE master_r.tenant_id = UUID_TO_BIN('11111111-1111-1111-1111-111111111111');

UPDATE mkt_campaign_replies
   SET tenant_id = UUID_TO_BIN('22222222-2222-2222-2222-222222222205')
 WHERE tenant_id = UUID_TO_BIN('11111111-1111-1111-1111-111111111111');
