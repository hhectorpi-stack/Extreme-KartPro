-- Tarea programada de Extreme Kart Pro: cada minuto llama a la función `api` con
-- { op: 'cron' }. El servidor corre las alertas automáticas (recordatorios, cumpleaños,
-- deudas) y actualiza las tasas si pasaron más de 10 minutos.
--
-- No es una migración porque lleva datos de cada proyecto. Se ejecuta una vez en el
-- SQL Editor de Supabase, después de `npx supabase db push` y de publicar la función.
-- Reemplaza los dos valores marcados con < >:
--   <URL de la función>  https://<ref-del-proyecto>.supabase.co/functions/v1/api
--   <EKP_CRON_SECRET>    el mismo valor que está en supabase/functions/.env

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Los valores quedan cifrados en Vault (no en el texto de la tarea).
select vault.create_secret('<URL de la función>', 'ekp_api_url', 'URL de la función api de Extreme Kart Pro');
select vault.create_secret('<EKP_CRON_SECRET>', 'ekp_cron_secret', 'Clave de la tarea programada de Extreme Kart Pro');

select cron.schedule(
  'ekp-cron',
  '* * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'ekp_api_url'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-ekp-cron', (select decrypted_secret from vault.decrypted_secrets where name = 'ekp_cron_secret')
    ),
    body := '{"op":"cron"}'::jsonb,
    timeout_milliseconds := 10000
  );
  $$
);

-- Para revisarla:      select * from cron.job_run_details order by start_time desc limit 10;
-- Para quitarla:       select cron.unschedule('ekp-cron');
-- Para cambiar la URL: select vault.update_secret((select id from vault.secrets where name = 'ekp_api_url'), '<nueva URL>');
