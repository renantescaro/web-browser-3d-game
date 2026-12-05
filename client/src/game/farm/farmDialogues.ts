// O que cada morador das fazendas fala quando o jogador puxa conversa. Uma fala é sorteada a cada
// Ação (sem repetir a anterior). O Chico fala de pitaia e chuchu, o Cleitinho do carburador do
// trator e da gasolina ruim, e a Benedita de queijo, leite e das compras na cidade.
import type { FarmNpcId } from "@jogo/shared/protocol";

export const FARM_DIALOGUES: Readonly<Record<FarmNpcId, readonly string[]>> = {
  chico: [
    "Ô, meu filho! Já comeu pitaia? Por fora parece um dragão, por dentro é doce que nem mel.",
    "Chuchu não tem gosto de nada, dizem. Bobagem! Chuchu tem gosto de chuchu, ora.",
    "Plantei pitaia em 1987 e até hoje ela dá fruta. Planta boa é que nem amigo velho.",
    "A pitaia gosta de sol e de pouca água. Igual eu, só que eu gosto de café também.",
    "Minha falecida fazia um chuchu refogado com alho que vinha gente da cidade só pra provar.",
    "Pé de chuchu cresce que é uma beleza. Se deixar, sobe no telhado e entra pela janela.",
    "Sabia que a pitaia só abre a flor de noite? Uma noite só! Fico acordado pra ver.",
    "Pitaia vermelha, pitaia branca, pitaia amarela… a amarela é a mais doce, anota aí.",
    "O segredo do chuchu é colher novinho, antes de criar espinho. Depois fica duro que nem eu.",
    "Tem gente que põe chuchu no bolo. Eu já pus no feijão, na sopa e uma vez no café, sem querer.",
    "Pitaia é cacto, sabia? Cacto que dá fruta. A natureza é caprichosa.",
    "Ando em zigue-zague porque o médico mandou caminhar. Ele não disse que era em linha reta.",
    "Quando eu era moço, chuchu era comida de porco. Hoje o povo paga caro na feira. Vai entender.",
    "Corta a pitaia no meio e come de colher, geladinha. Não tem sobremesa melhor no mundo.",
    "Meu chuchuzeiro tá carregado. Quer levar uns? Leva dez, que daqui a pouco nasce mais vinte.",
    "A pitaia precisa de uma estaca pra se apoiar. Que nem eu com a minha bengala, que esqueci lá dentro.",
    "Oitenta anos e nunca fiquei doente. É o chuchu, eu tenho certeza. Ou a pitaia. Ou os dois.",
    "Esse Cleitinho vive falando de carburador. No meu tempo era carroça, e a carroça nunca afogava.",
    "Pitaia com chuchu? Nunca provei junto. Hum… amanhã eu experimento e te conto.",
    "Se a pitaia murchar, não joga fora não: põe no pé da planta que vira adubo.",
  ],
  cleitinho: [
    "Fala, chefe! O carburador do meu trator tá afogando de novo. Acho que é a boia.",
    "Essa gasolina de hoje é muito ruim, cara. Metade é água, a outra metade é esperança.",
    "Limpei o giclê com arame fininho. Funcionou dois dias e entupiu de novo. Culpa da gasolina.",
    "Trator velho é carburado, nada de injeção eletrônica. Se quebrar, eu mesmo arrumo.",
    "Regulei a mistura de ar pela orelha: quando o motor para de engasgar, tá no ponto.",
    "Abasteci no posto da cidade e o trator soltou uma fumaça azul. Azul! Isso não é normal.",
    "Já tô no terceiro kit de reparo do carburador esse mês. A gasolina come a borracha toda.",
    "Se o trator morrer na subida, é o carburador. Se não pegar de manhã, é o carburador também.",
    "Meu sonho é ter um tanque de gasolina decente. Daquela que não deixa borra no copinho.",
    "Desmontei o carburador na mesa da cozinha. Minha mãe ainda não sabe. Não conta pra ela.",
    "Tem gente que põe aditivo. Eu já pus aditivo, reza e um pouco de fé. A fé funcionou melhor.",
    "O segredo é a marcha lenta: parafusinho de meia volta. Meia volta, não uma! Aprendi errando.",
    "Gasolina boa tem cheiro de gasolina. Essa daqui tem cheiro de removedor de esmalte.",
    "O trator tá parado no galpão porque a cuba do carburador tá cheia de ferrugem. De novo.",
    "Meus cachorros me seguem até no galpão. Um deles já sabe me passar a chave de fenda.",
    "Ando pelas fazendas oferecendo ajuda com motor. Ninguém aceita, mas eu sigo oferecendo.",
    "O seu Chico diz que carroça não afoga. Mas também não sobe morro carregada, né?",
    "A Benedita quer que eu leve o leite dela pra cidade de trator. Só se o carburador deixar.",
    "Filtrei a gasolina num pano de prato e saiu uma lama preta. Imagina o que vai pro motor!",
    "Um dia ainda monto um trator a álcool. Álcool pelo menos é honesto: é ruim e avisa.",
  ],
  benedita: [
    "Bom dia, meu bem! Já tirei o leite das vacas. Agora é hora de fazer queijo.",
    "Queijo bom precisa de leite fresquinho, coalho e paciência. A paciência é o mais difícil.",
    "Preciso ir na cidade fazer compras: sal, coalho, pano de queijo e um chinelo novo.",
    "Esse queijo meia-cura que eu faço fica pronto em vinte dias. Se ninguém roubar antes.",
    "A Mimosa dá o leite mais gordo do curral. Por isso o queijo dela fica mais amarelinho.",
    "Fui na cidade semana passada e o preço do sal subiu de novo. Onde é que isso vai parar?",
    "Leite de vaca que come capim verde é outra coisa. Dá até pra sentir o gosto do pasto.",
    "Requeijão eu faço no domingo, que é quando sobra leite. O Cleitinho come metade.",
    "Queijo minas frescal é pra comer logo. O curado aguenta, mas tem que virar todo dia.",
    "Na lista da cidade: farinha, açúcar, fósforo, linha de costura e umas formas de queijo.",
    "Já fiz queijo com cravo, com orégano e com pimenta. O de pimenta o seu Chico chorou de bom.",
    "Meus cavalos me ajudam a ir na cidade. Mas a carroça tá com a roda bamba, ai ai.",
    "Doce de leite eu faço no tacho, mexendo três horas sem parar. Braço de ferro, viu?",
    "Leite quente com canela antes de dormir. Minha avó fazia e eu faço até hoje.",
    "Se eu for na cidade amanhã, levo uns queijos pra vender na feira. Quer encomendar um?",
    "As vacas sabem a hora da ordenha. Quatro e meia da manhã elas já tão me chamando.",
    "O segredo do queijo é a salmoura. Nem muito sal, nem pouco. Na medida do coração.",
    "Coalhada com mel é o meu lanche preferido. Simples, barato e enche a barriga.",
    "Preciso comprar uma lata de leite nova na cidade. A velha já tá mais remendada que roupa de espantalho.",
    "Toda vez que vou na cidade alguém me pede queijo. Acho que vou abrir uma vendinha.",
  ],
};

/** Uma fala sorteada, diferente de `previous` (se houver mais de uma). */
export function randomLine(npc: FarmNpcId, previous: string | null): string {
  const lines = FARM_DIALOGUES[npc];
  const options = lines.length > 1 ? lines.filter((l) => l !== previous) : lines;
  return options[Math.floor(Math.random() * options.length)]!;
}
