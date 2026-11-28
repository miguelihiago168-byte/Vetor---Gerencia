module.exports={id:'000045_hse_risco_em_revisao',description:'Estado explícito para novas revisões de riscos',async up({run}){
  await run('ALTER TABLE hse_risco_revisoes DROP CONSTRAINT hse_risco_revisoes_estado_check');
  await run("ALTER TABLE hse_risco_revisoes ADD CONSTRAINT hse_risco_revisoes_estado_check CHECK(estado IN ('rascunho','aguardando_revisao','aguardando_aprovacao','aprovada','em_revisao','substituida','arquivada'))");
}};
