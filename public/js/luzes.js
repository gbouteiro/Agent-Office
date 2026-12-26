// As luzes das salas têm alcance curto, mas o three calcula o brilho de todas em cada píxel, mesmo quando somam zero.
// Aqui o ciclo salta as que estão longe: a imagem é a mesma. Tem de correr antes de se compilar o primeiro material.
import * as THREE from 'three';

const LOOP = `#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		vec3 toLight = pointLights[ i ].position - geometryPosition; float reach = pointLights[ i ].distance;
		if ( reach > 0.0 && dot( toLight, toLight ) >= reach * reach ) continue;
		getPointLightInfo( pointLights[ i ], geometryPosition, directLight );
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
#endif
`;
export function skipFarLights() {
  const src = THREE.ShaderChunk.lights_fragment_begin, from = src.indexOf('#if ( NUM_POINT_LIGHTS > 0 )'), to = src.indexOf('#if ( NUM_SPOT_LIGHTS > 0 )');
  if (from < 0 || to < from) return console.warn('luzes.js: o three mudou, as luzes ficam como estavam'); // versão nova da biblioteca
  THREE.ShaderChunk.lights_fragment_begin = src.slice(0, from) + LOOP + src.slice(to);
}
