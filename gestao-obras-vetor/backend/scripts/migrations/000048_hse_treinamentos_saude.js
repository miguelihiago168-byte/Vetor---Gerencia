module.exports={
  id:'000048_hse_treinamentos_saude',description:'Dados de realização de treinamento e restrição operacional de aptidão',
  async up({run}){
    await run("ALTER TABLE hse_avaliacoes ADD COLUMN IF NOT EXISTS instituicao TEXT NOT NULL DEFAULT ''");
    await run('ALTER TABLE hse_avaliacoes ADD COLUMN IF NOT EXISTS realizado_em DATE');
    await run("ALTER TABLE hse_saude_aptidoes ADD COLUMN IF NOT EXISTS restricao_operacional TEXT NOT NULL DEFAULT ''");
  }
};
