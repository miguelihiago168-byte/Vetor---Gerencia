const assert=require('node:assert/strict');
const {catalogoPessoas}=require('../services/rdoIdentidadeCatalogo');
const a={nome:'Ana',funcao:'Eletricista',origem:'usuario_sistema',usuario_id:3};
assert.equal(catalogoPessoas([a])[0].usuario_id,3);
assert.equal(catalogoPessoas([a,a])[0].usuario_id,3);
assert.equal(catalogoPessoas([a,{...a,usuario_id:4}])[0].usuario_id,null);
assert.equal(catalogoPessoas([a,{...a,usuario_id:null,mao_obra_direta_id:3}])[0].mao_obra_direta_id,null);
console.log('Identidades unicas e ambiguas do catalogo RDO verificadas.');
