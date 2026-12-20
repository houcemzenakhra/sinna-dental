-- Demo data for Sinna. Creates (or recreates) the demo clinic with realistic, entirely fictional data.
-- Usage: SELECT sinna_seed_demo();

CREATE OR REPLACE FUNCTION sinna_pick(arr anyarray) RETURNS anyelement LANGUAGE sql VOLATILE AS
$$ SELECT arr[1 + floor(random() * array_length(arr, 1))::int] $$;

CREATE OR REPLACE FUNCTION sinna_seed_demo() RETURNS text LANGUAGE plpgsql AS $fn$
DECLARE
  c uuid := gen_random_uuid();
  u_owner uuid := gen_random_uuid();
  u_dent uuid := gen_random_uuid();
  u_ast uuid := gen_random_uuid();
  u_acc uuid := gen_random_uuid();
  pw text := '$2b$12$MmIIuTfWY4i2KYc6ZO2P9OWvdpKHpDhOM2G/2NpRJsvJDU/aYBRv.';
  fn_f text[] := ARRAY['Amina','Yasmine','Meriem','Sarah','Imane','Lina','Nour','Khadidja','Fatima','Asma','Rania','Selma','Houda','Nesrine','Chaïma','Lydia','Wafa','Samira','Malika','Djamila'];
  fn_m text[] := ARRAY['Mohamed','Yacine','Karim','Amine','Sofiane','Walid','Riad','Nassim','Ilyes','Mehdi','Bilal','Hamza','Anis','Rachid','Omar','Farid','Hichem','Adel','Lotfi','Abdelkader'];
  lns text[] := ARRAY['Benali','Bouzid','Haddad','Mansouri','Belkacem','Cherif','Saidi','Boudiaf','Khelifi','Rahmani','Zerrouki','Meziane','Hamidi','Amrani','Taleb','Ouali','Bensalem','Djebbar','Lounis','Ferhat','Kaci','Brahimi','Slimani','Hadj','Aouadi'];
  cities text[] := ARRAY['Alger Centre','Bab Ezzouar','Hydra','Kouba','Chéraga','Birkhadem','Dély Ibrahim','Draria','El Biar','Ben Aknoun'];
  appt_types text[] := ARRAY['Consultation','Détartrage','Soins conservateurs','Endodontie','Extraction','Prothèse','Contrôle','Orthodontie','Urgence'];
  conds text[] := ARRAY['caries','filled','filled','crown','missing','root_canal','caries','implant','fracture','sealant'];
  surfs text[] := ARRAY['O','M','D','V','L','MO','OD','MOD'];
  methods text[] := ARRAY['cash','cash','cash','cash','card','ccp','baridimob','cheque'];
  p uuid; pl uuid; cyc uuid; conv uuid; conv2 uuid; wc uuid; a record; t timestamptz; i int; j int; n int; s int; d int; rno int := 0;
  fileno int := 1000; done_total int; ty text; dur int; amt int; sex text; dent uuid; day0 timestamp; st text;
BEGIN
  PERFORM setseed(0.42);

  DELETE FROM audit_logs WHERE clinic_id IN (SELECT id FROM clinics WHERE email = 'contact@sinna-demo.dz');
  DELETE FROM clinics WHERE email = 'contact@sinna-demo.dz';

  INSERT INTO clinics (id, name, address, city, phone, email, nif, work_start, work_end, plan, paid_until, onboarded, booking_slug, booking_enabled, ai_enabled, assistant_enabled, booking_message)
  VALUES (c, 'Cabinet Dentaire Dr. Benali', '12 rue Didouche Mourad', 'Alger', '023 45 67 89', 'contact@sinna-demo.dz', '000216099999999', '08:30', '17:30', 'cabinet', now() + interval '1 year', true,
    'demo', true, true, true, 'Le cabinet vous rappelle dans la journée pour confirmer votre rendez-vous.');

  INSERT INTO users (id, clinic_id, name, email, password_hash, role, color, is_demo, commission_pct) VALUES
    (u_owner, c, 'Dr. Samir Benali', 'titulaire@sinna.dz', pw, 'owner', '#e53a22', true, 0),
    (u_dent,  c, 'Dr. Lina Haddad', 'dentiste@sinna.dz', pw, 'dentist', '#0a8379', true, 35),
    (u_ast,   c, 'Nadia Belkacem', 'assistante@sinna.dz', pw, 'assistant', '#08d2b8', true, 0),
    (u_acc,   c, 'Karim Ouali', 'comptable@sinna.dz', pw, 'accountant', '#d97706', true, 0);

  INSERT INTO acts (clinic_id, code, name, category, price) VALUES
    (c,'CONS','Consultation et examen','Diagnostic',1500),
    (c,'RX','Radiographie rétro-alvéolaire','Diagnostic',1000),
    (c,'PANO','Radiographie panoramique','Diagnostic',3000),
    (c,'DETR','Détartrage et polissage','Prévention',3000),
    (c,'SCEL','Scellement de sillons','Prévention',2000),
    (c,'FLUO','Application de fluor','Prévention',1500),
    (c,'COMP1','Composite 1 face','Soins conservateurs',3500),
    (c,'COMP2','Composite 2 faces','Soins conservateurs',5000),
    (c,'COMP3','Composite 3 faces','Soins conservateurs',6500),
    (c,'PULP','Pulpotomie','Endodontie',4000),
    (c,'ENDO1','Traitement canalaire monoradiculée','Endodontie',8000),
    (c,'ENDO3','Traitement canalaire pluriradiculée','Endodontie',15000),
    (c,'EXT','Extraction simple','Chirurgie',2500),
    (c,'EXTC','Extraction chirurgicale (dent de sagesse)','Chirurgie',8000),
    (c,'SURF','Surfaçage radiculaire (par quadrant)','Parodontologie',6000),
    (c,'INLAY','Inlay-core','Prothèse fixe',9000),
    (c,'CCM','Couronne céramo-métallique','Prothèse fixe',25000),
    (c,'ZIRC','Couronne zircone','Prothèse fixe',45000),
    (c,'BRID','Bridge 3 éléments céramo-métallique','Prothèse fixe',70000),
    (c,'PAP','Prothèse amovible partielle','Prothèse amovible',35000),
    (c,'PAC','Prothèse amovible complète','Prothèse amovible',60000),
    (c,'IMPL','Implant (pose)','Implantologie',120000),
    (c,'BLAN','Blanchiment au fauteuil','Esthétique',25000),
    (c,'FAC','Facette céramique','Esthétique',40000),
    (c,'ODF','Orthodontie (séance mensuelle)','Orthodontie',8000),
    (c,'GOUT','Gouttière','Orthodontie',12000);

  FOR i IN 1..90 LOOP
    fileno := fileno + 1;
    sex := CASE WHEN random() < 0.55 THEN 'F' ELSE 'M' END;
    INSERT INTO patients (clinic_id, file_no, first_name, last_name, sex, birth_date, phone, city, blood_group, allergies, conditions, medications, consent_at, created_at, preferred_lang)
    VALUES (c, fileno,
      CASE WHEN sex = 'F' THEN sinna_pick(fn_f) ELSE sinna_pick(fn_m) END,
      sinna_pick(lns), sex,
      date '1948-01-01' + (random() * 26000)::int,
      sinna_pick(ARRAY['05','06','07']) || lpad((floor(random()*100000000))::int::text, 8, '0'),
      sinna_pick(cities),
      sinna_pick(ARRAY['A+','O+','B+','AB+','O-','A-']),
      CASE WHEN random() < 0.12 THEN sinna_pick(ARRAY['Pénicilline','Latex','Lidocaïne','AINS']) END,
      CASE WHEN random() < 0.25 THEN sinna_pick(ARRAY['Diabète type 2','Hypertension artérielle','Asthme','Cardiopathie','Grossesse (2e trimestre)']) END,
      CASE WHEN random() < 0.08 THEN 'Anticoagulant (Sintrom)' END,
      now() - (random() * 400 || ' days')::interval,
      now() - (random() * 400 || ' days')::interval,
      CASE WHEN random() < 0.25 THEN 'ar' ELSE 'fr' END)
    RETURNING id INTO p;

    -- Odontogram findings
    n := 1 + floor(random() * 6)::int;
    FOR j IN 1..n LOOP
      INSERT INTO tooth_records (clinic_id, patient_id, tooth, surfaces, condition, created_by, created_at)
      VALUES (c, p, (sinna_pick(ARRAY[1,2,3,4]) * 10 + 1 + floor(random() * 8)::int), sinna_pick(surfs), sinna_pick(conds), u_dent, now() - (random() * 200 || ' days')::interval);
    END LOOP;

    -- Completed treatments over the last 6 months
    done_total := 0;
    n := floor(random() * 8)::int;
    FOR j IN 1..n LOOP
      SELECT * INTO a FROM acts WHERE clinic_id = c ORDER BY random() LIMIT 1;
      t := now() - (power(random(), 1.3) * 360 || ' days')::interval;
      dent := CASE WHEN random() < 0.6 THEN u_owner ELSE u_dent END;
      INSERT INTO treatments (clinic_id, patient_id, dentist_id, act_id, label, tooth, price, status, done_at, created_at)
      VALUES (c, p, dent, a.id, a.name, CASE WHEN a.category IN ('Diagnostic','Prévention','Orthodontie') THEN NULL ELSE (sinna_pick(ARRAY[1,2,3,4]) * 10 + 1 + floor(random() * 8)::int) END,
              a.price, 'done', t, t);
      done_total := done_total + a.price;
      -- Most acts are paid, some leave a balance
      IF random() < 0.78 THEN
        amt := a.price;
      ELSE
        amt := (a.price * sinna_pick(ARRAY[0, 0.3, 0.5]))::int;
      END IF;
      IF amt > 0 THEN
        rno := rno + 1;
        INSERT INTO payments (clinic_id, patient_id, receipt_no, amount, method, received_by, created_at)
        VALUES (c, p, rno, amt, sinna_pick(methods)::pay_method, sinna_pick(ARRAY[u_ast, u_owner]), t + interval '20 minutes');
      END IF;
    END LOOP;

    -- Treatment plan for some patients
    IF random() < 0.4 THEN
      INSERT INTO plans (clinic_id, patient_id, title, status, created_by, created_at)
      VALUES (c, p, sinna_pick(ARRAY['Réhabilitation prothétique','Soins conservateurs','Plan implantaire','Orthodontie adulte','Assainissement parodontal']),
              sinna_pick(ARRAY['proposed','accepted','accepted','accepted','refused','completed']), u_owner, now() - (random() * 60 || ' days')::interval)
      RETURNING id INTO pl;
      n := 2 + floor(random() * 3)::int;
      FOR j IN 1..n LOOP
        SELECT * INTO a FROM acts WHERE clinic_id = c AND category NOT IN ('Diagnostic') ORDER BY random() LIMIT 1;
        INSERT INTO treatments (clinic_id, patient_id, plan_id, dentist_id, act_id, label, tooth, price, status)
        VALUES (c, p, pl, u_owner, a.id, a.name, (sinna_pick(ARRAY[1,2,3,4]) * 10 + 1 + floor(random() * 8)::int), a.price,
                sinna_pick(ARRAY['planned','planned','in_progress'])::treatment_status);
      END LOOP;
    END IF;
  END LOOP;

  -- Appointments: Saturday to Thursday (Friday closed), from 10 days ago to 12 days ahead
  day0 := date_trunc('day', now() AT TIME ZONE 'Africa/Algiers');
  FOR d IN -10..12 LOOP
    CONTINUE WHEN extract(isodow FROM (day0 + d * interval '1 day')) = 5;
    n := CASE WHEN d < 0 THEN 9 ELSE 6 + floor(random() * 6)::int END;
    FOR s IN 0..17 LOOP
      CONTINUE WHEN random() > n / 18.0;
      CONTINUE WHEN s IN (8, 9); -- lunch 12:30–13:30
      t := ((day0 + d * interval '1 day' + interval '8 hours 30 minutes' + s * interval '30 minutes') AT TIME ZONE 'Africa/Algiers');
      st := CASE
        WHEN t < now() - interval '45 minutes' THEN CASE WHEN random() < 0.9 THEN 'done' ELSE 'no_show' END
        WHEN t < now() THEN 'in_chair'
        WHEN t < now() + interval '75 minutes' AND d = 0 THEN 'arrived'
        WHEN random() < 0.6 THEN 'confirmed' ELSE 'booked' END;
      ty := sinna_pick(appt_types); dur := sinna_pick(ARRAY[30, 30, 60]);
      SELECT id INTO p FROM patients WHERE clinic_id = c ORDER BY random() LIMIT 1;
      INSERT INTO appointments (clinic_id, patient_id, dentist_id, starts_at, ends_at, type, chair, status, arrived_at)
      VALUES (c, p, CASE WHEN s % 2 = 0 THEN u_owner ELSE u_dent END, t, t + dur * interval '1 minute',
             ty, CASE WHEN s % 2 = 0 THEN 1 ELSE 2 END, st::appt_status,
             CASE WHEN st IN ('arrived','in_chair') THEN now() - (random() * 25 || ' minutes')::interval END);
    END LOOP;
  END LOOP;

  -- Old check-ups (7 to 11 months ago) so the 6-month recall list has patients in the demo.
  FOR i IN 1..12 LOOP
    SELECT id INTO p FROM patients pp WHERE clinic_id = c
      AND NOT EXISTS (SELECT 1 FROM appointments ap WHERE ap.patient_id = pp.id) ORDER BY random() LIMIT 1;
    EXIT WHEN p IS NULL;
    t := now() - ((210 + floor(random() * 120)::int) || ' days')::interval;
    INSERT INTO appointments (clinic_id, patient_id, dentist_id, starts_at, ends_at, type, chair, status)
    VALUES (c, p, u_owner, t, t + interval '30 minutes', 'Contrôle', 1, 'done');
  END LOOP;

  -- Prescriptions
  INSERT INTO prescriptions (clinic_id, patient_id, dentist_id, items, created_at)
  SELECT c, id, u_owner,
    jsonb_build_array(
      jsonb_build_object('drug','Amoxicilline 1 g','dosage','1 comprimé matin et soir','duration','7 jours'),
      jsonb_build_object('drug','Paracétamol 1 g','dosage','1 comprimé si douleur, max 3/jour','duration','5 jours'),
      jsonb_build_object('drug','Bain de bouche chlorhexidine 0,12 %','dosage','2 fois par jour après brossage','duration','10 jours')),
    now() - (random() * 90 || ' days')::interval
  FROM patients WHERE clinic_id = c ORDER BY random() LIMIT 25;

  -- Lab orders
  FOR i IN 1..14 LOOP
    SELECT id INTO p FROM patients WHERE clinic_id = c ORDER BY random() LIMIT 1;
    INSERT INTO lab_orders (clinic_id, patient_id, lab, item, tooth, shade, due_date, cost, status, created_at)
    VALUES (c, p, sinna_pick(ARRAY['Labo Dental Art (Kouba)','Prothèse Plus (Bab Ezzouar)','Zircon Lab (Hydra)']),
      sinna_pick(ARRAY['Couronne céramo-métallique','Couronne zircone','Bridge 3 éléments','Prothèse amovible partielle','Gouttière de blanchiment','Inlay-core']),
      (sinna_pick(ARRAY[1,2,3,4]) * 10 + 1 + floor(random() * 7)::int)::text,
      sinna_pick(ARRAY['A1','A2','A3','B1','B2']),
      (now() + ((random() * 20) - 5 || ' days')::interval)::date,
      sinna_pick(ARRAY[6000, 9000, 12000, 18000, 25000]),
      sinna_pick(ARRAY['to_send','sent','sent','received','fitted'])::lab_status,
      now() - (random() * 20 || ' days')::interval);
  END LOOP;

  -- Inventory
  INSERT INTO inventory (clinic_id, name, category, unit, quantity, min_quantity, unit_price, supplier) VALUES
    (c,'Gants nitrile (M)','Hygiène','boîte de 100',4,10,1200,'Dentalia Alger'),
    (c,'Masques chirurgicaux','Hygiène','boîte de 50',18,8,600,'Dentalia Alger'),
    (c,'Anesthésique articaïne 4 %','Anesthésie','boîte de 50 carpules',2,4,6500,'MedDent DZ'),
    (c,'Composite A2','Soins conservateurs','seringue 4 g',9,5,2800,'MedDent DZ'),
    (c,'Composite A3','Soins conservateurs','seringue 4 g',3,5,2800,'MedDent DZ'),
    (c,'Adhésif universel','Soins conservateurs','flacon 5 ml',6,3,5200,'MedDent DZ'),
    (c,'Limes K (15-40)','Endodontie','boîte de 6',12,6,900,'Endo Plus'),
    (c,'Hypochlorite de sodium 2,5 %','Endodontie','litre',5,3,450,'Endo Plus'),
    (c,'Alginate','Prothèse','sachet 500 g',7,4,1500,'Dentalia Alger'),
    (c,'Silicone de précision','Prothèse','kit',1,2,9800,'Dentalia Alger'),
    (c,'Sachets de stérilisation','Stérilisation','boîte de 200',3,5,1700,'Steri DZ'),
    (c,'Pâte prophylactique','Prévention','pot 340 g',8,2,1400,'MedDent DZ');

  -- Expenses (last 12 months)
  FOR d IN 0..11 LOOP
    INSERT INTO expenses (clinic_id, label, category, amount, spent_on, created_by) VALUES
      (c, 'Loyer du cabinet', 'Loyer', 90000, (date_trunc('month', now()) - d * interval '1 month')::date, u_acc),
      (c, 'Salaire assistante', 'Salaires', 45000, (date_trunc('month', now()) - d * interval '1 month' + interval '27 days')::date, u_acc),
      (c, 'Électricité et eau (Sonelgaz)', 'Charges', 8000 + floor(random()*4000)::int, (date_trunc('month', now()) - d * interval '1 month' + interval '10 days')::date, u_acc),
      (c, 'Fournitures dentaires', 'Fournitures', 25000 + floor(random()*20000)::int, (date_trunc('month', now()) - d * interval '1 month' + interval '5 days')::date, u_acc),
      (c, 'Laboratoire de prothèse', 'Laboratoire', 30000 + floor(random()*40000)::int, (date_trunc('month', now()) - d * interval '1 month' + interval '15 days')::date, u_acc);
  END LOOP;

  INSERT INTO audit_logs (clinic_id, user_id, action, details) VALUES (c, u_owner, 'demo.seeded', 'Données de démonstration générées');
  -- Advanced features: intake forms, online requests, waitlist, payment plans, perio exams, clinical notes
  FOR a IN SELECT DISTINCT ON (ap.patient_id) ap.patient_id, pt.first_name, pt.last_name FROM appointments ap JOIN patients pt ON pt.id = ap.patient_id
           WHERE ap.clinic_id = c AND ap.starts_at >= now() - interval '1 day' AND ap.starts_at < now() + interval '3 days' LOOP
    IF random() < 0.55 THEN
      INSERT INTO intake_forms (clinic_id, patient_id, token_hash, lang, status, answers, signed_name, submitted_at, expires_at, created_by, created_at)
      VALUES (c, a.patient_id, md5(random()::text || a.patient_id::text), 'fr', 'submitted',
        jsonb_build_object('diabetes', random() < 0.2, 'hypertension', random() < 0.2, 'anticoagulant', random() < 0.1, 'smoker', random() < 0.3, 'allergyPenicillin', random() < 0.1),
        a.last_name || ' ' || a.first_name, now() - interval '2 days', now() + interval '5 days', u_ast, now() - interval '3 days');
    END IF;
  END LOOP;

  INSERT INTO booking_requests (clinic_id, kind, source, first_name, last_name, phone, reason, starts_at, flexibility, status, created_at) VALUES
    (c, 'booking', 'online', 'Imane', 'KACI', '0551203040', 'Détartrage', date_trunc('hour', now() + interval '2 days') + interval '1 hour', NULL, 'new', now() - interval '3 hours'),
    (c, 'booking', 'online', 'Walid', 'BOUDIAF', '0662334455', 'Douleur molaire', date_trunc('hour', now() + interval '1 day') + interval '2 hours', NULL, 'new', now() - interval '50 minutes'),
    (c, 'booking', 'online', 'Sara', 'MEZIANI', '0770112233', 'Contrôle', date_trunc('hour', now() + interval '4 days'), NULL, 'new', now() - interval '1 day'),
    (c, 'waitlist', 'online', 'Rachid', 'TOUATI', '0555667788', 'Couronne', NULL, 'Les matins', 'new', now() - interval '2 days'),
    (c, 'waitlist', 'staff', 'Lynda', 'HAMIDI', '0699887766', 'Blanchiment', NULL, 'Samedi ou après 16h', 'contacted', now() - interval '4 days');

  FOR a IN SELECT pl.id, pl.patient_id, pl.title, COALESCE(SUM(t.price), 0)::int AS total FROM plans pl JOIN treatments t ON t.plan_id = pl.id
           WHERE pl.clinic_id = c AND pl.status = 'accepted' GROUP BY pl.id HAVING SUM(t.price) >= 20000 ORDER BY random() LIMIT 5 LOOP
    INSERT INTO payment_plans (clinic_id, patient_id, treatment_plan_id, label, total, created_by, created_at)
    VALUES (c, a.patient_id, a.id, a.title, a.total, u_owner, now() - interval '50 days') RETURNING id INTO pl;
    FOR j IN 1..3 LOOP
      INSERT INTO installments (clinic_id, payment_plan_id, seq, due_date, amount, paid_at)
      VALUES (c, pl, j, (now() - interval '50 days' + (j - 1) * interval '1 month')::date,
        CASE WHEN j < 3 THEN (a.total / 3 / 100) * 100 ELSE a.total - 2 * ((a.total / 3 / 100) * 100) END,
        CASE WHEN j = 1 THEN now() - interval '50 days' WHEN j = 2 AND random() < 0.4 THEN now() - interval '18 days' END);
    END LOOP;
  END LOOP;

  FOR a IN SELECT id FROM patients WHERE clinic_id = c ORDER BY random() LIMIT 4 LOOP
    FOR j IN 0..1 LOOP
      INSERT INTO perio_charts (clinic_id, patient_id, dentist_id, teeth, notes, created_at)
      SELECT c, a.id, u_dent, jsonb_object_agg(tt::text, jsonb_build_object(
          'mob', CASE WHEN random() < 0.08 THEN 1 ELSE 0 END, 'missing', false,
          'b', (SELECT jsonb_agg(jsonb_build_object('pd', GREATEST(1, 2 + floor(random() * (5 - 2 * j))::int), 'bop', random() < (0.35 - 0.2 * j), 'rec', NULL)) FROM generate_series(1, 3)),
          'l', (SELECT jsonb_agg(jsonb_build_object('pd', GREATEST(1, 2 + floor(random() * (5 - 2 * j))::int), 'bop', random() < (0.35 - 0.2 * j), 'rec', NULL)) FROM generate_series(1, 3)))),
        CASE WHEN j = 0 THEN 'Bilan initial · tartre abondant, hygiène à renforcer' ELSE 'Réévaluation après surfaçage · nette amélioration' END,
        now() - ((1 - j) * 120 + 5) * interval '1 day'
      FROM unnest(ARRAY[18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28,48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38]) AS tt;
    END LOOP;
    INSERT INTO clinical_notes (clinic_id, patient_id, dentist_id, subjective, objective, assessment, plan, ai_drafted, created_at)
    VALUES (c, a.id, u_dent, 'Saignements au brossage depuis plusieurs mois.', 'Poches de 4 à 6 mm en secteur 1 et 4, tartre sous-gingival, BOP 32 %.',
      'Parodontite généralisée, à confirmer au bilan radiographique.', 'Détartrage-surfaçage en 2 séances, enseignement de l''hygiène, réévaluation à 3 mois.', true, now() - interval '125 days');
  END LOOP;

  -- Sterilisation: three released cycles and one waiting for validation, pouches partly traced to patients.
  FOR j IN 1..4 LOOP
    INSERT INTO steri_cycles (clinic_id, cycle_no, sterilizer, program, status, indicator, operator_id, released_by, released_at, created_at)
    VALUES (c, j, 'Autoclave Melag 23', CASE WHEN j % 2 = 0 THEN 'Prion 134 °C · 18 min' ELSE 'Standard 134 °C · 4 min' END,
      CASE WHEN j = 4 THEN 'pending' ELSE 'passed' END, CASE WHEN j = 4 THEN NULL ELSE 'Virage complet, test Bowie-Dick OK' END,
      u_ast, CASE WHEN j = 4 THEN NULL ELSE u_dent END, CASE WHEN j = 4 THEN NULL ELSE now() - (8 - 2 * j) * interval '1 day' + interval '2 hours' END,
      now() - (8 - 2 * j) * interval '1 day') RETURNING id INTO cyc;
    FOR i IN 1..6 LOOP
      INSERT INTO steri_packs (clinic_id, cycle_id, code, contents, expires_on, used_at, used_patient_id, used_by)
      SELECT c, cyc, 'C' || lpad(j::text, 4, '0') || '-' || lpad(i::text, 2, '0'),
        (ARRAY['Kit examen','Kit soins','Kit extraction','Kit endo','Kit détartrage','Kit chirurgie'])[i],
        (now() + interval '90 days')::date,
        CASE WHEN j < 3 AND i <= 4 THEN now() - (6 - 2 * j) * interval '1 day' + i * interval '1 hour' END,
        CASE WHEN j < 3 AND i <= 4 THEN (SELECT id FROM patients WHERE clinic_id = c ORDER BY file_no OFFSET (j * 7 + i) LIMIT 1) END,
        CASE WHEN j < 3 AND i <= 4 THEN u_dent END;
    END LOOP;
  END LOOP;

  -- WhatsApp assistant: two sample conversations (simulated, so nothing is sent).
  INSERT INTO wa_conversations (clinic_id, phone, name, status, simulated, unread, last_message_at)
  VALUES (c, '213551203040', 'Imane K.', 'bot', true, 0, now() - interval '40 minutes') RETURNING id INTO wc;
  INSERT INTO wa_messages (clinic_id, conversation_id, direction, author, body, action, created_at) VALUES
    (c, wc, 'in', 'patient', 'Bonjour, je voudrais un rendez-vous pour un détartrage svp', NULL, now() - interval '45 minutes'),
    (c, wc, 'out', 'bot', 'Bonjour Imane ! Voici nos prochains créneaux libres : demain 10h00, demain 14h30, samedi 09h00. Lequel vous convient ?', NULL, now() - interval '44 minutes'),
    (c, wc, 'in', 'patient', 'Samedi 9h c''est parfait', NULL, now() - interval '41 minutes'),
    (c, wc, 'out', 'bot', 'C''est noté : samedi à 09h00 pour un détartrage. Le cabinet vous confirme très vite. À bientôt !', 'book', now() - interval '40 minutes');
  INSERT INTO wa_conversations (clinic_id, phone, name, status, simulated, unread, last_message_at)
  VALUES (c, '213662334455', 'Walid B.', 'human', true, 1, now() - interval '12 minutes') RETURNING id INTO wc;
  INSERT INTO wa_messages (clinic_id, conversation_id, direction, author, body, action, created_at) VALUES
    (c, wc, 'in', 'patient', 'Salam, 3andi wja3 kbir f darsa w khedi ntafakh', NULL, now() - interval '13 minutes'),
    (c, wc, 'out', 'bot', 'Je suis désolé pour la douleur. Je transmets tout de suite votre message à l''équipe, qui vous rappelle en priorité.', 'handoff', now() - interval '12 minutes');

  -- Conventions: an employer and a mutual, a few covered patients, one statement waiting for payment.
  INSERT INTO conventions (clinic_id, name, kind, contact, discount_pct, coverage_pct, annual_ceiling, notes)
  VALUES (c, 'Sonatrach · œuvres sociales', 'company', 'Service médico-social, Hydra · 023 48 00 00', 10, 80, 60000, 'Paiement à 45 jours, joindre la copie de la carte')
  RETURNING id INTO conv;
  INSERT INTO conventions (clinic_id, name, kind, contact, discount_pct, coverage_pct, annual_ceiling, notes)
  VALUES (c, 'Mutuelle de l''Éducation', 'mutual', 'Agence Alger-Centre', 0, 50, NULL, NULL) RETURNING id INTO conv2;
  UPDATE patients SET convention_id = conv, member_no = 'SH-' || (40000 + file_no)
    WHERE id IN (SELECT id FROM patients WHERE clinic_id = c ORDER BY file_no OFFSET 2 LIMIT 6);
  UPDATE patients SET convention_id = conv2, member_no = 'ME-' || (7000 + file_no)
    WHERE id IN (SELECT id FROM patients WHERE clinic_id = c ORDER BY file_no OFFSET 12 LIMIT 3);
  WITH ln AS (
    SELECT t.id, t.done_at, t.patient_id, pt.last_name || ' ' || pt.first_name AS name, pt.member_no, ac.code, t.label, t.tooth, t.price,
      round(t.price * 0.8)::int AS org
    FROM treatments t JOIN patients pt ON pt.id = t.patient_id LEFT JOIN acts ac ON ac.id = t.act_id
    WHERE pt.convention_id = conv AND t.status = 'done'
      AND t.done_at >= date_trunc('month', now() - interval '2 months') AND t.done_at < date_trunc('month', now() - interval '1 month')
  ), ins AS (
    INSERT INTO convention_statements (clinic_id, convention_id, number, period, total, organism_total, lines, status, created_by, created_at)
    SELECT c, conv, 1, to_char(now() - interval '2 months', 'YYYY-MM'), COALESCE(SUM(price), 0), COALESCE(SUM(org), 0),
      COALESCE(jsonb_agg(jsonb_build_object('treatmentId', id, 'date', to_char(done_at + interval '1 hour', 'YYYY-MM-DD'), 'patientId', patient_id, 'patient', name,
        'memberNo', member_no, 'code', code, 'label', label, 'tooth', tooth, 'price', price, 'organism', org, 'patientShare', price - org) ORDER BY done_at), '[]'::jsonb),
      'issued', u_acc, date_trunc('month', now() - interval '1 month') + interval '3 days'
    FROM ln HAVING count(*) > 0 RETURNING id
  )
  UPDATE treatments SET convention_statement_id = (SELECT id FROM ins) WHERE id IN (SELECT id FROM ln) AND EXISTS (SELECT 1 FROM ins);

  RETURN c::text;
END
$fn$;
