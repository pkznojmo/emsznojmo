import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Ochrana osobních údajů | EMS Znojmo',
  description: 'Informace o zpracování osobních údajů klientů EMS Znojmo.',
};

export default function OchranaUdajuPage() {
  return (
    <main className="bg-white text-gray-900">
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <article className="prose prose-gray max-w-none">
          <header className="mb-12">
            <h1 className="mb-3 text-4xl font-bold tracking-tight text-gray-950 sm:text-5xl">
              Ochrana osobních údajů
            </h1>
            <p className="text-base font-medium text-gray-600">
              Informace o zpracování osobních údajů klientů EMS Znojmo
            </p>
            <p className="mt-4 text-sm text-gray-500">Účinné od 10. prosince 2026</p>
          </header>

          <section className="mb-10">
            <h2>1. Kdo je správcem vašich údajů</h2>
            <p>
              Správcem osobních údajů je Plavecký klub Znojmo z. s., IČO 06441254,
              se sídlem Marušky Kudeříkové 622/8, 669 02 Znojmo (dále jen
              „správce“). Kontaktovat nás můžete na e-mailu{' '}
              <a href="mailto:info@pkznojmo.cz">info@pkznojmo.cz</a> nebo na
              telefonu +420 777 535 302.
            </p>
          </section>

          <section className="mb-10">
            <h2>2. Jaké údaje zpracováváme a proč</h2>
            <p>
              Rozsah údajů závisí na tom, zda si u nás vytvoříte účet, rezervujete
              lekci, nakoupíte kredit, poukaz nebo oblečení, případně nás
              kontaktujete.
            </p>
            <ul>
              <li>
                <strong>Účet a komunikace:</strong> jméno, příjmení, e-mail,
                telefon, přihlašovací údaje a obsah zpráv. Používáme je pro
                vytvoření a správu účtu, komunikaci a poskytování objednaných
                služeb.
              </li>
              <li>
                <strong>Členství a rezervace:</strong> informace o žádosti a
                stavu členství, rezervovaných termínech, absolvovaných či
                zrušených lekcích a trenérovi. Potřebujeme je pro vedení členství,
                rozvrhu a čerpání služeb.
              </li>
              <li>
                <strong>Nákupy a platby:</strong> objednané služby a produkty,
                stav a identifikátor platby, počet kreditů, poukazy a objednávky
                oblečení. Údaje zpracováváme kvůli vyřízení objednávky,
                reklamaci, účetnictví a ochraně právních nároků. Údaje o platební
                kartě zadáváte platební bráně GoPay; správce je ve svém systému
                neukládá.
              </li>
              <li>
                <strong>Další údaje v profilu:</strong> datum narození, adresa,
                rodné číslo používané jako variabilní symbol pro identifikaci
                platby, velikost oblečení, cíle tréninku a poznámky, pokud je
                uvedete. Používáme je jen v rozsahu potřebném pro správu účtu a
                poskytování služeb.
              </li>
              <li>
                <strong>Údaje o zdraví:</strong> pokud nám je sdělíte při
                posouzení bezpečnosti tréninku nebo vyplníte zdravotní dotazník,
                zpracujeme je pouze pro posouzení, zda lze EMS trénink bezpečně
                poskytnout. Jde o zvláštní kategorii osobních údajů a zpracování
                se opírá o váš výslovný souhlas. Souhlas můžete odvolat; bez
                potřebných informací nemusíme být schopni trénink bezpečně
                poskytnout.
              </li>
            </ul>
          </section>

          <section className="mb-10">
            <h2>3. Právní důvody zpracování</h2>
            <p>
              Údaje zpracováváme v rozsahu potřebném pro uzavření a plnění
              smlouvy, splnění povinností stanovených právními předpisy a ochranu
              našich právních nároků. Údaje, které nejsou nezbytné pro tyto
              účely, zpracováváme jen tehdy, pokud pro to máme odpovídající právní
              důvod. Zdravotní údaje zpracováváme na základě výslovného souhlasu
              podle čl. 9 odst. 2 písm. a) GDPR.
            </p>
          </section>

          <section className="mb-10">
            <h2>4. Komu mohou být údaje zpřístupněny</h2>
            <p>
              K údajům mají přístup pouze pověření pracovníci a trenéři v rozsahu
              potřebném pro jejich práci. Provoz webu, uživatelských účtů a
              databáze zajišťuje Supabase; online platby zpracovává GoPay a
              provozní e-maily jsou odesílány prostřednictvím služby Resend.
              Těmto poskytovatelům předáváme jen údaje potřebné k zajištění dané
              služby. Údaje můžeme zpřístupnit také účetním, právním poradcům a
              orgánům veřejné moci, pokud to vyžaduje zákon nebo ochrana právních
              nároků.
            </p>
          </section>

          <section className="mb-10">
            <h2>5. Jak dlouho údaje uchováváme</h2>
            <p>
              Údaje o účtu, členství, rezervacích a čerpání služeb uchováváme po
              dobu trvání účtu nebo smluvního vztahu. Po jeho skončení uchováme
              jen ty údaje, které potřebujeme pro splnění zákonných povinností,
              účetnictví a ochranu právních nároků, a to po dobu vyžadovanou
              příslušnými předpisy nebo nezbytnou pro tyto účely. Zdravotní údaje
              uchováváme jen po dobu potřebnou k bezpečnému poskytování služby a
              k doložení souhlasu či řešení případného nároku. Po uplynutí
              příslušné doby údaje vymažeme nebo anonymizujeme.
            </p>
          </section>

          <section className="mb-10">
            <h2>6. Předávání údajů mimo Evropský hospodářský prostor</h2>
            <p>
              Primární databáze a uživatelské účty v Supabase jsou umístěny v
              regionu nastaveném pro náš projekt. Poskytovatel může v omezených
              případech zpracovávat údaje také v dalších zemích, včetně USA a
              Singapuru; pro příslušné mezinárodní předávání uvádí použití
              standardních smluvních doložek. Služba Resend ukládá údaje
              související s e-maily v USA. Její podmínky pro předávání z EHP
              uvádějí standardní smluvní doložky a účast v rámci EU–US Data
              Privacy Framework. Přesné umístění projektu Supabase závisí na
              nastavení projektu.
            </p>
          </section>

          <section className="mb-10">
            <h2>7. Vaše práva</h2>
            <p>
              Za podmínek stanovených GDPR můžete požádat o přístup ke svým
              osobním údajům, jejich opravu, výmaz nebo omezení zpracování.
              V případech, kdy se zpracování opírá o souhlas, jej můžete kdykoli
              odvolat. Máte také právo vznést námitku, požadovat přenositelnost
              údajů, pokud se uplatní, a podat stížnost u{' '}
              <a href="https://uoou.gov.cz/">Úřadu pro ochranu osobních údajů</a>.
              Se žádostí se na nás obraťte na info@pkznojmo.cz.
            </p>
          </section>

          <section className="mb-10">
            <h2>8. Technické údaje a přihlášení</h2>
            <p>
              Při používání webu se zpracovávají technické údaje potřebné pro
              bezpečný provoz a přihlášení k uživatelskému účtu. Přihlašovací
              údaje a relace zajišťuje služba Supabase. Nezbytné technické
              prostředky nepoužíváme k reklamnímu sledování.
            </p>
          </section>

          <section>
            <h2>9. Změny těchto informací</h2>
            <p>
              Tyto informace můžeme aktualizovat, pokud se změní způsob
              zpracování údajů nebo právní požadavky. Aktuální znění je vždy
              dostupné na této stránce.
            </p>
          </section>
        </article>
      </div>
    </main>
  );
}
