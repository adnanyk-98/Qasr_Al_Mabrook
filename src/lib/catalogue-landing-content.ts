import type { Locale } from "@/lib/locales";

type CatalogueLandingLink = {
  href: string;
  label: string;
};

type CategoryLandingContent = {
  heading: string;
  seoDescription: string;
  intro: string;
  linkHeading: string;
  links: CatalogueLandingLink[];
};

type ProductLandingContent = {
  heading: string;
  seoTitle: string;
  seoDescription: string;
  intro?: string;
  description: string;
  imageAlt?: string;
  brandName?: string;
  sections?: Array<{
    heading: string;
    items: string[];
  }>;
};

export function getCategoryLandingFallback<T extends { slug: string }>(
  category: T | null | undefined,
  locale: Locale,
) {
  if (!category) return null;

  const landingContent = getCategoryLandingContent(locale, category.slug);
  if (!landingContent) return null;

  return {
    ...category,
    name: landingContent.heading,
    shortDescription: landingContent.seoDescription,
    description: landingContent.intro,
    seoTitle: null,
    seoDescription: landingContent.seoDescription,
    hasExactLocaleTranslation: true,
  };
}

export function getCategoryLandingContent(
  locale: Locale,
  slug: string,
): CategoryLandingContent | null {
  if (slug === "measuring-tape") {
    return locale === "ar"
      ? {
          heading: "أشرطة قياس Yokohama",
          seoDescription:
            "تعرّف على أشرطة قياس Yokohama بطول 5 و5.5 و7.5 أمتار. يقع قصر المبارك في الشارقة، الإمارات العربية المتحدة.",
          intro:
            "تضم هذه الفئة أشرطة قياس Yokohama بطول 5 و5.5 و7.5 أمتار. يقع قصر المبارك في الشارقة، الإمارات العربية المتحدة؛ ويمكنك مقارنة الخيارات المعروضة وخصائص كل منتج المسجلة.",
          linkHeading: "استكشف أشرطة القياس المدرجة",
          links: [
            { href: "/products/5m-measuring-tape-green", label: "شريط قياس 5 أمتار" },
            {
              href: "/products/5-5m-measuring-tape-green",
              label: "شريط قياس 5.5 أمتار",
            },
            {
              href: "/products/7-5m-measuring-tape-green",
              label: "شريط قياس 7.5 أمتار",
            },
          ],
        }
      : {
          heading: "Yokohama Measuring Tapes",
          seoDescription:
            "Explore Yokohama measuring tapes in the UAE, with 5M, 5.5M and 7.5M lengths listed. Qasr Al Mabrook is based in Sharjah.",
          intro:
            "This category features Yokohama measuring tapes in 5M, 5.5M and 7.5M lengths. Qasr Al Mabrook is based in Sharjah, UAE; compare the listed options and each product's recorded features.",
          linkHeading: "Explore listed measuring tape models",
          links: [
            {
              href: "/products/5m-measuring-tape-green",
              label: "5M Measuring Tape Green",
            },
            {
              href: "/products/5-5m-measuring-tape-green",
              label: "5.5M Measuring Tape Green",
            },
            {
              href: "/products/7-5m-measuring-tape-green",
              label: "7.5M Measuring Tape Green",
            },
          ],
        };
  }

  if (slug === "gloves") {
    return locale === "ar"
      ? {
          heading: "قفازات DPL الصناعية المطاطية",
          seoDescription:
            "استكشف قفازات DPL Grandeur 70 المطاطية الصناعية ببطانة فلوك وسمك 28 ميل. استفسر من قصر المبارك عن التوريد للشركات في الإمارات.",
          intro:
            "تضم فئة القفازات قفازات DPL Grandeur 70 المهنية. وتُظهر بيانات المنتج تركيبة من النيوبرين والمطاط الطبيعي، وبطانة داخلية من الفلوك، وسمكًا يبلغ 28 ميل أو 0.70 مم، وأسطحًا منقوشة على راحة اليد والأصابع. تواصل مع قصر المبارك للاستفسار عن التوريد للشركات في الإمارات.",
          linkHeading: "تعرّف على قفازات DPL الصناعية",
          links: [
            {
              href: "/products/dpl-gloves",
              label: "قفازات DPL Grandeur 70 المطاطية الصناعية",
            },
          ],
        }
      : {
          heading: "Industrial Rubber Gloves",
          seoDescription:
            "Explore DPL Grandeur 70 industrial rubber gloves with neoprene, flock lining and 28 mil thickness. Ask Qasr Al Mabrook about UAE bulk supply.",
          intro:
            "This category features DPL Grandeur 70 industrial rubber gloves. The product listing describes neoprene and natural rubber, a flock-lined interior, 28 mil (0.70 mm) thickness and textured palm and finger surfaces. Contact Qasr Al Mabrook about business supply in the UAE.",
          linkHeading: "View DPL industrial rubber gloves",
          links: [
            {
              href: "/products/dpl-gloves",
              label: "DPL Grandeur 70 Industrial Rubber Gloves",
            },
          ],
        };
  }

  if (slug === "safety-shoes") {
    return locale === "ar"
      ? {
          heading: "أحذية سلامة VAULTEX",
          seoDescription:
            "تعرّف على أحذية السلامة من VAULTEX لاحتياجات العمل والمشتريات الصناعية في الإمارات. استفسر عن تفاصيل الطراز والتوريد بالجملة.",
          intro:
            "تعرض هذه الفئة أحذية السلامة من VAULTEX لاحتياجات العمل والمشتريات الصناعية. تواصل مع قصر المبارك في الشارقة لتأكيد تفاصيل الطراز وخيارات التوريد بالجملة في الإمارات.",
          linkHeading: "استكشف أحذية السلامة من VAULTEX",
          links: [
            {
              href: "/products/vaultex-safety-shoes",
              label: "أحذية سلامة VAULTEX للعمل",
            },
          ],
        }
      : {
          heading: "VAULTEX SAFETY SHOES",
          seoDescription:
            "Explore VAULTEX safety shoes for workplace and industrial procurement in the UAE. Ask Qasr Al Mabrook to confirm model details and bulk supply.",
          intro:
            "This category lists VAULTEX safety shoes for workplace sourcing. Contact Qasr Al Mabrook in Sharjah, UAE, to confirm model details and bulk supply options.",
          linkHeading: "Explore VAULTEX safety shoes for work",
          links: [
            {
              href: "/products/vaultex-safety-shoes",
              label: "VAULTEX Safety Shoes for Work",
            },
          ],
        };
  }

  return null;
}

export function getProductLandingContent(
  locale: Locale,
  slug: string,
): ProductLandingContent | null {
  if (slug === "vaultex-safety-shoes") {
    return locale === "ar"
      ? {
          heading: "أحذية سلامة VAULTEX",
          brandName: "VAULTEX",
          seoTitle: "أحذية سلامة VAULTEX للعمل | قصر المبارك",
          seoDescription:
            "تعرّف على أحذية السلامة من VAULTEX لاستخدامات العمل والتوريد الصناعي في الإمارات. تواصل معنا لتأكيد تفاصيل الطراز والتوريد بالجملة.",
          intro:
            "استكشف أحذية السلامة من VAULTEX لاحتياجات العمل والمشتريات الصناعية في الإمارات. تواصل مع فريقنا لتأكيد تفاصيل الطراز والتوريد بالجملة.",
          description:
            "أحذية السلامة من VAULTEX مدرجة في كتالوج قصر المبارك. تواصل معنا للاستفسار عن تفاصيل المنتج.",
          imageAlt: "أحذية السلامة من VAULTEX للعمل",
          sections: [
            {
              heading: "تحقق من متطلبات الحماية",
              items: [
                "قارن ميزات الحماية المطلوبة مع تقييم مخاطر موقع العمل.",
                "تحقق من ميزات الطراز ومعاييره من وثائق المنتج الحالية؛ لا يفترض هذا الإدراج تصنيفًا محددًا.",
              ],
            },
            {
              heading: "استفسارات الشركات",
              items: [
                "تواصل معنا لتأكيد تفاصيل المنتج الحالية وخيارات التوريد بالجملة في الإمارات.",
              ],
            },
          ],
        }
      : {
          heading: "VAULTEX SAFETY SHOES",
          brandName: "VAULTEX",
          seoTitle: "VAULTEX Safety Shoes for Work | Qasr Al Mabrook",
          seoDescription:
            "Explore VAULTEX safety shoes for workplace and industrial procurement in the UAE. Contact our team to confirm current model details and bulk supply.",
          intro:
            "Explore VAULTEX safety footwear for workplace and industrial procurement in the UAE. Contact our team to confirm current model details and bulk supply.",
          description:
            "VAULTEX safety shoes are listed in the Qasr Al Mabrook catalogue. Contact us to enquire about product details.",
          imageAlt: "VAULTEX safety shoes for work",
          sections: [
            {
              heading: "Check footwear requirements",
              items: [
                "Compare required protective features with the worksite risk assessment.",
                "Confirm model-specific features and standards in current product documents; this listing does not assume a particular rating.",
              ],
            },
            {
              heading: "Business enquiries",
              items: [
                "Contact our team to confirm current product details and bulk supply options in the UAE.",
              ],
            },
          ],
        };
  }

  if (slug === "pajama") {
    return locale === "ar"
      ? {
          heading: "بيجاما رجالي من Citylife",
          seoTitle: "بيجاما رجالي من Citylife",
          seoDescription:
            "تعرّف على بيجاما Citylife الرجالية بقصة عادية وتصاميم مربعة ومنقوشة. يقع قصر المبارك في الشارقة، الإمارات.",
          description:
            "بنطال بيجاما رجالي من Citylife بقصة عادية، بتصاميم مربعة ومنقوشة تناسب النوم والارتداء المنزلي المريح.",
        }
      : {
          heading: "Citylife Men's Pajama",
          seoTitle: "Citylife Men's Pajama",
          seoDescription:
            "Explore Citylife men's pajama trousers in regular-fit checked and printed styles. Qasr Al Mabrook is based in Sharjah, UAE.",
          description:
            "Citylife men's pajama trousers are described as regular fit, with checked and printed styling for comfortable sleepwear and relaxed homewear.",
        };
  }

  if (slug !== "dpl-gloves") return null;

  return locale === "ar"
    ? {
        heading: "قفازات DPL Grandeur 70 الصناعية المطاطية",
        brandName: "DPL",
        seoTitle: "قفازات DPL Grandeur 70 الصناعية | قصر المبارك",
        seoDescription:
          "قفازات DPL Grandeur 70 المطاطية للعمل، ببطانة فلوك وسمك 28 ميل. استفسر عن توريدها للشركات في الإمارات من قصر المبارك بالشارقة.",
        intro:
          "قفازات مطاطية صناعية من DPL Grandeur 70 بتركيبة من النيوبرين والمطاط الطبيعي. استفسر عن التوريد للشركات في الإمارات.",
        description:
          "قفازات DPL Grandeur 70 الصناعية المطاطية مصنوعة من النيوبرين والمطاط الطبيعي، مع بطانة داخلية من الفلوك. يبلغ سمكها 28 ميل أو 0.70 مم، وتتميز راحة اليد والأصابع بأسطح منقوشة. يوفر الكف الممتد تغطية إضافية حول المعصم وأسفل اليد.",
        imageAlt: "قفازات DPL Grandeur 70 الصناعية المطاطية",
        sections: [
          {
            heading: "المواد والبنية",
            items: [
              "تركيبة من النيوبرين والمطاط الطبيعي مع بطانة داخلية من الفلوك.",
              "سمك 28 ميل أو 0.70 مم، مع أسطح منقوشة على راحة اليد والأصابع.",
              "كف ممتد يوفر تغطية إضافية حول المعصم وأسفل اليد.",
            ],
          },
          {
            heading: "العلامات المسجلة للمنتج",
            items: [
              "تسجل بيانات المنتج الغسل بالكلور والعلامات Type A: AKLMNPT وEN 388:2016 – 3110X وEN ISO 374. يرجى التحقق من العبوة والوثائق الحالية عند اختيار المنتج.",
            ],
          },
        ],
      }
    : {
        heading: "DPL Grandeur 70 Industrial Rubber Gloves",
        brandName: "DPL",
        seoTitle: "DPL Grandeur 70 Industrial Gloves",
        seoDescription:
          "DPL Grandeur 70 industrial gloves with neoprene, natural rubber, flock lining and 28 mil thickness. Ask about business supply in the UAE.",
        intro:
          "DPL Grandeur 70 industrial rubber gloves use neoprene and natural rubber with a flock-lined interior. Ask our team about business supply in the UAE.",
        description:
          "DPL Grandeur 70 industrial rubber gloves are made from neoprene and natural rubber with a flock-lined interior. They are 28 mil (0.70 mm) thick, with textured palm and finger surfaces. The extended cuff provides additional wrist and lower-hand coverage.",
        imageAlt: "DPL Grandeur 70 industrial rubber gloves",
        sections: [
          {
            heading: "Materials and construction",
            items: [
              "Neoprene and natural rubber construction with a flock-lined interior.",
              "28 mil (0.70 mm) thickness, with textured surfaces across the palm and fingers.",
              "The extended cuff provides additional coverage around the wrist and lower hand.",
            ],
          },
          {
            heading: "Recorded product markings",
            items: [
              "The product listing records chlorine washing and Type A: AKLMNPT, EN 388:2016 – 3110X, and EN ISO 374 markings. Verify current packaging and supplier documents when selecting.",
            ],
          },
        ],
      };
}

export function getHomepageCatalogueLinks(locale: Locale): CatalogueLandingLink[] {
  return locale === "ar"
    ? [
        { href: "/categories/measuring-tape", label: "أشرطة قياس Yokohama" },
        { href: "/categories/gloves", label: "قفازات DPL الصناعية" },
        {
          href: "/products/dpl-gloves",
          label: "قفازات DPL Grandeur 70 المطاطية الصناعية",
        },
        { href: "/categories/safety-shoes", label: "أحذية السلامة" },
        { href: "/products/vaultex-safety-shoes", label: "أحذية سلامة VAULTEX للعمل" },
      ]
    : [
        { href: "/categories/measuring-tape", label: "Yokohama Measuring Tapes" },
        { href: "/categories/gloves", label: "DPL Industrial Gloves" },
        {
          href: "/products/dpl-gloves",
          label: "DPL Grandeur 70 Industrial Rubber Gloves",
        },
        { href: "/categories/safety-shoes", label: "Safety Shoes" },
        {
          href: "/products/vaultex-safety-shoes",
          label: "VAULTEX Safety Shoes for Work",
        },
      ];
}
