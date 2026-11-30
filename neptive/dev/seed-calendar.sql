-- LOCAL DEMO ONLY: a Casa Pandora plan "PED Novembre 2026 – Gennaio 2027" with items in several months, on the
-- Rome-midnight boundaries, one item after the period (March 2027, February stays empty) and one without
-- a post. Used to check the month navigation of the PED calendar (neptive/dev/qa-calendar.mjs).
-- Run through seed-calendar.sh (local pzn-postgres only). Posts are DRAFT copies of an existing Casa Pandora
-- post; nothing is queued, nothing can publish. `seed-calendar.sh remove` deletes everything it created.
\set ON_ERROR_STOP on
\set org      '''d6d585e7-d225-4225-9f96-d8b595c53d72'''
\set customer '''fd131113-859b-4d55-9567-4c4d4ce68352'''
\set plan     '''ca1e0000-0000-4000-8000-000000000000'''
\set model    '''67a0ce0e-d0af-4167-944e-73c37c968cb9'''

begin;
delete from neptive_editorial_plan_items where "planId" = :plan;
delete from neptive_editorial_plans where id = :plan;
delete from "Post" where id like 'ca1e1000-%';

\if :{?remove}
\else
insert into neptive_editorial_plans(id, "orgId", "customerId", name, "periodStart", "periodEnd", status, objectives, "createdAt", "updatedAt")
values (:plan, :org, :customer, 'PED Novembre 2026 – Gennaio 2027 (QA calendario)', '2026-11-01 00:00:00', '2027-01-31 00:00:00',
        'CLIENT_REVIEW', 'Piano di prova locale per la navigazione dei mesi.', now(), now());

-- (n, title, publish instant in UTC): comments give the Rome time
create temp table cal(n int, title text, at timestamp);
insert into cal values
 (1, 'Novembre: apertura del mese',                '2026-11-03 16:30:00'), -- 03 Nov 17:30 Rome
 (2, 'Novembre: ultimo giorno, 23:30 Roma',         '2026-11-30 22:30:00'), -- 30 Nov 23:30 Rome
 (3, 'Dicembre: 1 dicembre, 00:30 Roma',            '2026-11-30 23:30:00'), -- 01 Dec 00:30 Rome (30 Nov in UTC)
 (4, 'Dicembre: metà mese',                         '2026-12-15 16:30:00'),
 (5, 'Dicembre: seconda storia dello stesso giorno','2026-12-15 18:00:00'),
 (6, 'Gennaio: 1 gennaio, 00:30 Roma',              '2026-12-31 23:30:00'), -- 01 Jan 00:30 Rome (31 Dec in UTC)
 (7, 'Gennaio: fine mese',                          '2027-01-27 16:30:00'),
 (8, 'Fuori periodo: marzo 2027',                   '2027-03-02 16:30:00');

insert into "Post"(id, state, "publishDate", "organizationId", "integrationId", content, "group", title, settings, image, "createdAt", "updatedAt")
select 'ca1e1000-0000-4000-8000-00000000000' || c.n, 'DRAFT', c.at, m."organizationId", m."integrationId",
       replace(m.content, 'Ad Arezzo non c''è', c.title || ' · Ad Arezzo non c''è'),
       'ca1e6000-0000-4000-8000-00000000000' || c.n, c.title, m.settings, m.image, now(), now()
from cal c, "Post" m where m.id = :model;

insert into neptive_editorial_plan_items(id, "planId", "postGroup", title, notes, position, "createdAt", "updatedAt")
select 'ca1e2000-0000-4000-8000-00000000000' || c.n, :plan, 'ca1e6000-0000-4000-8000-00000000000' || c.n, c.title, 'Seed locale calendario', c.n, now(), now()
from cal c;
insert into neptive_editorial_plan_items(id, "planId", "postGroup", title, notes, position, "createdAt", "updatedAt")
values ('ca1e2000-0000-4000-8000-000000000099', :plan, null, 'Senza data: da pianificare', 'Seed locale calendario', 99, now(), now());
\endif
commit;
