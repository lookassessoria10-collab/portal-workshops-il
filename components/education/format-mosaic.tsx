import Image, { getImageProps } from "next/image";
import { cn } from "@/lib/utils";

const folder = "/images/educacao/formatos";

// Larguras reais do mosaico: 12 colunas em até 1232px no desktop, 2 colunas no tablet, 1 no celular.
const third = "(min-width: 1312px) 395px, (min-width: 1024px) 31vw, (min-width: 640px) 50vw, 100vw";

const formats = [
  {
    file: "01-casos-simulados.webp",
    title: "Casos simulados",
    text: "Pacientes e situações fictícias. As informações aparecem aos poucos e cada escolha muda o caminho.",
    alt: "Pessoa de camiseta preta conversa com uma profissional de jaleco em um consultório claro.",
    span: "sm:col-span-2 lg:col-span-7",
    ratio: "aspect-[16/9]",
    sizes: "(min-width: 1312px) 709px, (min-width: 1024px) 57vw, 100vw"
  },
  {
    file: "02-anatomia-exploravel.webp",
    title: "Anatomia explorável",
    text: "Imagens em camadas, regiões clicáveis e reconhecimento sem rótulos, com material licenciado e revisado.",
    alt: "Rosto de perfil, de olhos fechados, com a mão enluvada de uma profissional apontando a região da maçã do rosto.",
    span: "lg:col-span-5",
    // No desktop a altura vem da primeira imagem da linha (subgrid).
    ratio: "aspect-[4/3] lg:aspect-auto",
    sizes: "(min-width: 1312px) 535px, (min-width: 1024px) 43vw, (min-width: 640px) 50vw, 100vw"
  },
  {
    file: "03-laboratorio-de-materiais.webp",
    title: "Laboratório de materiais",
    text: "Comparações de características físicas em bancada, sempre com fonte verificável.",
    alt: "Espátula de metal espalha um gel transparente sobre uma placa de vidro, ao lado de uma segunda amostra.",
    span: "lg:col-span-4",
    ratio: "aspect-[4/3]",
    sizes: third
  },
  {
    file: "04-linha-do-tempo.webp",
    title: "Linha do tempo",
    text: "Momentos de uma situação fictícia para interpretar dados e discutir desfechos.",
    alt: "Três retratos em preto e branco da mesma pessoa, lado a lado sobre um caderno aberto.",
    span: "lg:col-span-4",
    ratio: "aspect-[4/3]",
    sizes: third
  },
  {
    file: "05-desafios-visuais.webp",
    title: "Desafios visuais",
    text: "Atividades curtas de identificação e associação. Sem ranking público.",
    alt: "Close de um olhar atento, voltado para baixo, atrás de óculos de armação dourada fina.",
    span: "lg:col-span-4",
    ratio: "aspect-[4/3]",
    sizes: third
  }
];

const photo = "object-cover";

/** Workshops comentados: um arquivo por enquadramento; o navegador baixa só o que vai mostrar. */
function WorkshopPhoto() {
  const common = {
    alt: "Grupo de profissionais reunido em volta de uma mesa acompanha a explicação de uma colega, que aponta para o próprio rosto.",
    fill: true
  };
  const { props: { srcSet: wide, sizes: wideSizes } } = getImageProps({ ...common, src: `${folder}/06-workshops-comentados-computador.webp`, sizes: "(min-width: 1312px) 1232px, 100vw" });
  // O 3:1 do tablet sai do arquivo 16:9, que mantém todos os rostos; o corte sobra embaixo.
  const { props: { alt, ...base } } = getImageProps({ ...common, src: `${folder}/06-workshops-comentados-celular.webp`, sizes: "100vw", className: cn(photo, "sm:object-[50%_22%]") });
  return (
    <picture>
      <source media="(min-width: 1024px)" srcSet={wide} sizes={wideSizes} />
      <img alt={alt} {...base} />
    </picture>
  );
}

function Frame({ ratio, children }: { ratio: string; children: React.ReactNode }) {
  return <div className={cn("edu-photo relative overflow-hidden rounded-2xl bg-edu-line", ratio)}>{children}</div>;
}

const cell = "edu-card edu-reveal lg:row-span-2 lg:grid lg:grid-rows-subgrid lg:gap-y-4";

function Caption({ title, text }: { title: string; text: string }) {
  return (
    <div className="mt-4 lg:mt-0">
      <h3 className="text-2xl font-bold">{title}</h3>
      <p className="mt-1 max-w-lg text-edu-stone">{text}</p>
    </div>
  );
}

/** Seção "Seis jeitos de estudar" da página pública. As capas geradas (Cover) seguem no resto da plataforma. */
export function FormatMosaic() {
  return (
    <>
      <ul className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-12">
        {formats.map((item) => (
          <li key={item.file} className={cn(cell, item.span)}>
            <Frame ratio={item.ratio}>
              <Image src={`${folder}/${item.file}`} alt={item.alt} fill sizes={item.sizes} className={photo} />
            </Frame>
            <Caption title={item.title} text={item.text} />
          </li>
        ))}
        <li className={cn(cell, "sm:col-span-2 lg:col-span-12")}>
          <Frame ratio="aspect-[16/9] sm:aspect-[3/1] lg:aspect-[5/1]"><WorkshopPhoto /></Frame>
          <Caption title="Workshops comentados" text="Trechos dos workshops da IL combinados com atividades para fixar o que foi visto." />
        </li>
      </ul>
      <p className="mt-10 text-[0.9375rem] text-edu-stone">Imagens ilustrativas. Não são registros de pacientes nem de procedimentos da IL.</p>
    </>
  );
}
