REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.tg_set_updated_at() FROM PUBLIC, anon, authenticated;

ALTER TABLE public.study_sessions DROP CONSTRAINT study_sessions_plan_item_id_fkey;
ALTER TABLE public.generated_questions DROP CONSTRAINT generated_questions_plan_item_id_fkey;
COMMENT ON TABLE public.study_plan IS 'DEPRECATED: replaced by study_blocks';

CREATE TABLE public.study_blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  ordem integer NOT NULL DEFAULT 0,
  tipo text NOT NULL DEFAULT 'estudo',
  origem_block_id uuid NULL REFERENCES public.study_blocks(id) ON DELETE SET NULL,
  passada integer NOT NULL DEFAULT 0,
  vestibular text NOT NULL,
  materia text NOT NULL,
  topico text NOT NULL,
  descricao text,
  duracao_min integer NOT NULL DEFAULT 45,
  disponivel_em date NOT NULL DEFAULT CURRENT_DATE,
  concluido boolean NOT NULL DEFAULT false,
  concluido_em timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.study_blocks TO authenticated;
GRANT ALL ON public.study_blocks TO service_role;
ALTER TABLE public.study_blocks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "study_blocks self all" ON public.study_blocks
  FOR ALL TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
CREATE INDEX study_blocks_user_queue_idx ON public.study_blocks (user_id, concluido, disponivel_em, ordem);
CREATE INDEX study_blocks_origem_idx ON public.study_blocks (origem_block_id);

CREATE INDEX gq_plan_item_idx ON public.generated_questions (plan_item_id);
CREATE INDEX qa_question_idx ON public.question_attempts (question_id);
CREATE INDEX ss_user_idx ON public.study_sessions (user_id);

ALTER POLICY "profiles self select" ON public.profiles USING ((select auth.uid()) = id);
ALTER POLICY "profiles self insert" ON public.profiles WITH CHECK ((select auth.uid()) = id);
ALTER POLICY "profiles self update" ON public.profiles USING ((select auth.uid()) = id) WITH CHECK ((select auth.uid()) = id);
ALTER POLICY "study_sessions self all" ON public.study_sessions USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
ALTER POLICY "gq self all" ON public.generated_questions USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
ALTER POLICY "qa self all" ON public.question_attempts USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
ALTER POLICY "wr self all" ON public.weakness_reports USING ((select auth.uid()) = user_id) WITH CHECK ((select auth.uid()) = user_id);
