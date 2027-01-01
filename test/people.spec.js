/* global describe, it, before, after, assert, Zotero, Components */
// The answers of the sources here were recorded, then renamed: names, ids and addresses are invented.

// People (people.ts, branch people2; plan approved by MJT 2026-11-22: "I want
// that data only in Weavero, in a structured way, with a special interface
// especially designed to build and check the data on other researchers").
//
// - The record (lib/people-record.ts): every fact with each source's value
//   side by side; Keep / Reject / Edit; a choice survives every Refresh; a
//   later conflicting value comes as an alternative marked new; a rejected one
//   never comes back.
// - The sources read into lines (lib/people-sources.ts): OpenAlex, ORCID,
//   theses.fr and IdRef (confirmed), Wikidata (doctoral advisor P184 / student
//   P185, the QLever mirror's answer recorded 2026-11-22), the followed lists.
// - The People tab: Add to People from an author (the right-click entry), the
//   lookup -- with the NETWORK MOCKED: every request goes through the plugin's
//   `_wvPeopleGet`, answered here from the public APIs' own answers, recorded
//   once on 2026-11-22 for Aldwin Saubrel, a public researcher of the research
//   doc (Dorvin Lostrel's name search for the homonyms), trimmed to the parts the
//   parsers read; `Zotero.HTTP.request` refuses while the suite runs -- the
//   facts side by side, the links, the family tree, the publications marked in
//   the library, Build from followed authors with its progress and Stop.
// - people.json holds it all; NOTHING is written into any Zotero library (the
//   item, note and collection counts are taken around every action).
// Everything made is erased at the end (the items, people.json, the cache).

describe("Weavero — People: the records, the sources, the People tab", function () {
    this.timeout(180000);
    let wv, lib, win, doc, ZT;
    const made = { items: [] };
    let origHttp = null, httpCalls = [];
    const calls = [];
    // Per test: a fixture changed, an answer that fails, a slow answer.
    const over = { theses: null, failORCID: false, failWDQS: true, slow: 0 };

    // The recorded answers (2026-11-22), see the header.
    const FX = {
     "openalexAuthor": {
      "id": "https://openalex.org/A9900007111",
      "display_name": "Aldwin Saubrel",
      "display_name_alternatives": [
       "A Saubrel",
       "A. SAUBREL",
       "A. Saubrel",
       "Aldwin Saubrel",
       "Saubrel, A",
       "Saubrel, Aldwin"
      ],
      "orcid": "https://orcid.org/0000-0000-0007-1029",
      "works_count": 219,
      "last_known_institutions": [
       {
        "id": "https://openalex.org/I154570441",
        "ror": "https://ror.org/02t274463",
        "display_name": "University of California, Santa Barbara",
        "country_code": "US",
        "type": "education",
        "lineage": [
         "https://openalex.org/I154570441"
        ]
       },
       {
        "id": "https://openalex.org/I66946132",
        "ror": "https://ror.org/047s2c258",
        "display_name": "University of Maryland, College Park",
        "country_code": "US",
        "type": "education",
        "lineage": [
         "https://openalex.org/I66946132"
        ]
       }
      ],
      "affiliations": [
       {
        "institution": {
         "id": "https://openalex.org/I102197404",
         "ror": "https://ror.org/028rypz17",
         "display_name": "Université Paris-Sud",
         "country_code": "FR",
         "type": "education",
         "lineage": [
          "https://openalex.org/I102197404",
          "https://openalex.org/I277688954"
         ]
        },
        "years": [
         2018,
         2017
        ]
       },
       {
        "institution": {
         "id": "https://openalex.org/I113428412",
         "ror": "https://ror.org/04zmssz18",
         "display_name": "École Normale Supérieure de Lyon",
         "country_code": "FR",
         "type": "education",
         "lineage": [
          "https://openalex.org/I113428412",
          "https://openalex.org/I203339264"
         ]
        },
        "years": [
         2010
        ]
       },
       {
        "institution": {
         "id": "https://openalex.org/I123791789",
         "ror": "https://ror.org/02fdb8q57",
         "display_name": "Saint-Gobain (France)",
         "country_code": "FR",
         "type": "company",
         "lineage": [
          "https://openalex.org/I123791789"
         ]
        },
        "years": [
         2017,
         2015,
         2012
        ]
       },
       {
        "institution": {
         "id": "https://openalex.org/I1294671590",
         "ror": "https://ror.org/02feahw73",
         "display_name": "Centre National de la Recherche Scientifique",
         "country_code": "FR",
         "type": "government",
         "lineage": [
          "https://openalex.org/I1294671590"
         ]
        },
        "years": [
         2024,
         2020,
         2019,
         2018,
         2017,
         2016,
         2015,
         2014,
         2013,
         2012,
         2010
        ]
       },
       {
        "institution": {
         "id": "https://openalex.org/I136199984",
         "ror": "https://ror.org/03vek6s52",
         "display_name": "Harvard University",
         "country_code": "US",
         "type": "education",
         "lineage": [
          "https://openalex.org/I136199984"
         ]
        },
        "years": [
         2010
        ]
       },
       {
        "institution": {
         "id": "https://openalex.org/I154570441",
         "ror": "https://ror.org/02t274463",
         "display_name": "University of California, Santa Barbara",
         "country_code": "US",
         "type": "education",
         "lineage": [
          "https://openalex.org/I154570441"
         ]
        },
        "years": [
         2026,
         2025,
         2024,
         2023,
         2022,
         2021,
         2020,
         2019,
         2018
        ]
       },
       {
        "institution": {
         "id": "https://openalex.org/I20089843",
         "ror": "https://ror.org/00hx57361",
         "display_name": "Princeton University",
         "country_code": "US",
         "type": "education",
         "lineage": [
          "https://openalex.org/I20089843"
         ]
        },
        "years": [
         2015,
         2014,
         2013
        ]
       },
       {
        "institution": {
         "id": "https://openalex.org/I21491767",
         "ror": "https://ror.org/035xkbk20",
         "display_name": "Aix-Marseille Université",
         "country_code": "FR",
         "type": "education",
         "lineage": [
          "https://openalex.org/I21491767"
         ]
        },
        "years": [
         2017,
         2014,
         2013,
         2012
        ]
       },
       {
        "institution": {
         "id": "https://openalex.org/I277688954",
         "ror": "https://ror.org/03xjwb503",
         "display_name": "Université Paris-Saclay",
         "country_code": "FR",
         "type": "education",
         "lineage": [
          "https://openalex.org/I277688954"
         ]
        },
        "years": [
         2024,
         2018,
         2017
        ]
       },
       {
        "institution": {
         "id": "https://openalex.org/I2803209242",
         "ror": "https://ror.org/00pjdza24",
         "display_name": "University of California System",
         "country_code": "US",
         "type": "education",
         "lineage": [
          "https://openalex.org/I2803209242"
         ]
        },
        "years": [
         2021
        ]
       },
       {
        "institution": {
         "id": "https://openalex.org/I4210118056",
         "ror": "https://ror.org/02byv2846",
         "display_name": "Fluides, Automatique et Systèmes Thermiques",
         "country_code": "FR",
         "type": "facility",
         "lineage": [
          "https://openalex.org/I1294671590",
          "https://openalex.org/I277688954",
          "https://openalex.org/I4210118056"
         ]
        },
        "years": [
         2024,
         2018,
         2017
        ]
       },
       {
        "institution": {
         "id": "https://openalex.org/I4210141213",
         "ror": "https://ror.org/04kadgz77",
         "display_name": "Surface du Verre et Interfaces",
         "country_code": "FR",
         "type": "facility",
         "lineage": [
          "https://openalex.org/I1294671590",
          "https://openalex.org/I4210098836",
          "https://openalex.org/I4210141213"
         ]
        },
        "years": [
         2020,
         2019,
         2018,
         2017,
         2016,
         2015,
         2014,
         2012
        ]
       },
       {
        "institution": {
         "id": "https://openalex.org/I4210142713",
         "ror": "https://ror.org/03zq0xc17",
         "display_name": "Institut de Recherche sur les Phénomènes Hors Équilibre",
         "country_code": "FR",
         "type": "facility",
         "lineage": [
          "https://openalex.org/I1294671590",
          "https://openalex.org/I21491767",
          "https://openalex.org/I4210095849",
          "https://openalex.org/I4210142713",
          "https://openalex.org/I4210142724"
         ]
        },
        "years": [
         2017,
         2014,
         2013,
         2012,
         2011,
         2010,
         2009
        ]
       },
       {
        "institution": {
         "id": "https://openalex.org/I4210142724",
         "ror": "https://ror.org/040baw385",
         "display_name": "Centrale Méditerranée",
         "country_code": "FR",
         "type": "education",
         "lineage": [
          "https://openalex.org/I4210142724"
         ]
        },
        "years": [
         2014,
         2013
        ]
       },
       {
        "institution": {
         "id": "https://openalex.org/I4387154789",
         "ror": "https://ror.org/04mnmrh54",
         "display_name": "Saint-Gobain Recherche Paris",
         "country_code": "FR",
         "type": "facility",
         "lineage": [
          "https://openalex.org/I4387154789"
         ]
        },
        "years": [
         2017,
         2015,
         2012
        ]
       },
       {
        "institution": {
         "id": "https://openalex.org/I57206974",
         "ror": "https://ror.org/0190ak572",
         "display_name": "New York University",
         "country_code": "US",
         "type": "education",
         "lineage": [
          "https://openalex.org/I57206974"
         ]
        },
        "years": [
         2017
        ]
       },
       {
        "institution": {
         "id": "https://openalex.org/I66946132",
         "ror": "https://ror.org/047s2c258",
         "display_name": "University of Maryland, College Park",
         "country_code": "US",
         "type": "education",
         "lineage": [
          "https://openalex.org/I66946132"
         ]
        },
        "years": [
         2026,
         2025,
         2024,
         2023
        ]
       },
       {
        "institution": {
         "id": "https://openalex.org/I889458895",
         "ror": "https://ror.org/02zhqgq86",
         "display_name": "University of Hong Kong",
         "country_code": "HK",
         "type": "education",
         "lineage": [
          "https://openalex.org/I889458895"
         ]
        },
        "years": [
         2013,
         2012
        ]
       }
      ],
      "ids": {
       "openalex": "https://openalex.org/A9900007111",
       "orcid": "https://orcid.org/0000-0000-0007-1029",
       "observed_orcids": [
        "https://orcid.org/0000-0000-0007-1029"
       ]
      }
     },
     "openalexSearchSaubrel": {
      "meta": {
       "count": 1
      },
      "results": [
       {
        "id": "https://openalex.org/A9900007111",
        "display_name": "Aldwin Saubrel",
        "orcid": "https://orcid.org/0000-0000-0007-1029",
        "works_count": 219,
        "last_known_institutions": [
         {
          "id": "https://openalex.org/I154570441",
          "ror": "https://ror.org/02t274463",
          "display_name": "University of California, Santa Barbara",
          "country_code": "US",
          "type": "education",
          "lineage": [
           "https://openalex.org/I154570441"
          ]
         },
         {
          "id": "https://openalex.org/I66946132",
          "ror": "https://ror.org/047s2c258",
          "display_name": "University of Maryland, College Park",
          "country_code": "US",
          "type": "education",
          "lineage": [
           "https://openalex.org/I66946132"
          ]
         }
        ]
       }
      ],
      "group_by": []
     },
     "openalexSearchLostrel": {
      "meta": {
       "count": 7
      },
      "results": [
       {
        "id": "https://openalex.org/A9900007102",
        "display_name": "Dorvin Lostrel",
        "orcid": "https://orcid.org/0000-0000-0007-1053",
        "works_count": 1424,
        "last_known_institutions": [
         {
          "id": "https://openalex.org/I4210088711",
          "ror": "https://ror.org/0087djs12",
          "display_name": "Max Planck Institute for Dynamics and Self-Organization",
          "country_code": "DE",
          "type": "facility",
          "lineage": [
           "https://openalex.org/I149899117",
           "https://openalex.org/I4210088711"
          ]
         },
         {
          "id": "https://openalex.org/I4210122839",
          "ror": "https://ror.org/02n9d1732",
          "display_name": "Max Planck University of Twente Center for Complex Fluid Dynamics",
          "country_code": "NL",
          "type": "facility",
          "lineage": [
           "https://openalex.org/I149899117",
           "https://openalex.org/I4210122839",
           "https://openalex.org/I94624287"
          ]
         },
         {
          "id": "https://openalex.org/I94624287",
          "ror": "https://ror.org/006hf6230",
          "display_name": "University of Twente",
          "country_code": "NL",
          "type": "education",
          "lineage": [
           "https://openalex.org/I94624287"
          ]
         }
        ]
       },
       {
        "id": "https://openalex.org/A9900007112",
        "display_name": "Lostrel Dorvin",
        "orcid": null,
        "works_count": 2,
        "last_known_institutions": null
       },
       {
        "id": "https://openalex.org/A9900007113",
        "display_name": "Dorvin Lostrel",
        "orcid": null,
        "works_count": 1,
        "last_known_institutions": null
       },
       {
        "id": "https://openalex.org/A9900007114",
        "display_name": "Dorvin Lostrel",
        "orcid": null,
        "works_count": 11,
        "last_known_institutions": null
       },
       {
        "id": "https://openalex.org/A9900007115",
        "display_name": "Dorvin Lostrel",
        "orcid": null,
        "works_count": 3,
        "last_known_institutions": null
       }
      ],
      "group_by": []
     },
     "openalexWorks": {
      "meta": {
       "count": 200
      },
      "results": [
       {
        "id": "https://openalex.org/W7900000101",
        "doi": "https://doi.org/10.1016/j.jcp.2026.9915533",
        "publication_year": 2026
       },
       {
        "id": "https://openalex.org/W7900000102",
        "doi": "https://doi.org/10.1039/z6sm90328z",
        "publication_year": 2026
       },
       {
        "id": "https://openalex.org/W7900000103",
        "doi": "https://doi.org/10.48550/arxiv.2610.99543",
        "publication_year": 2026
       },
       {
        "id": "https://openalex.org/W7900000104",
        "doi": "https://doi.org/10.1039/z6sm90482z",
        "publication_year": 2026
       },
       {
        "id": "https://openalex.org/W7900000105",
        "doi": "https://doi.org/10.1039/z6sm90314z",
        "publication_year": 2026
       },
       {
        "id": "https://openalex.org/W7900000106",
        "doi": "https://doi.org/10.1039/z6sm90482z/v2/response1",
        "publication_year": 2026
       },
       {
        "id": "https://openalex.org/W7900000107",
        "doi": "https://doi.org/10.1017/jfm.2026.99597",
        "publication_year": 2026
       },
       {
        "id": "https://openalex.org/W7900000108",
        "doi": "https://doi.org/10.17632/wvtestdata",
        "publication_year": 2026
       },
       {
        "id": "https://openalex.org/W7900000109",
        "doi": "https://doi.org/10.1103/wvt1-wvt1",
        "publication_year": 2026
       },
       {
        "id": "https://openalex.org/W7900000110",
        "doi": "https://doi.org/10.1103/wvt2-wvt2",
        "publication_year": 2026
       },
       {
        "id": "https://openalex.org/W7900000111",
        "doi": "https://doi.org/10.13016/wvte-stwv",
        "publication_year": 2026
       },
       {
        "id": "https://openalex.org/W7900000112",
        "doi": "https://doi.org/10.1146/annurev-fluid-990224-991013",
        "publication_year": 2025
       },
       {
        "id": "https://openalex.org/W7900000113",
        "doi": "https://doi.org/10.1103/wvt3-wvt3",
        "publication_year": 2025
       },
       {
        "id": "https://openalex.org/W7900000114",
        "doi": "https://doi.org/10.1016/j.jcis.2025.9937518",
        "publication_year": 2025
       },
       {
        "id": "https://openalex.org/W7900000115",
        "doi": "https://doi.org/10.1017/jfm.2025.99127",
        "publication_year": 2025
       },
       {
        "id": "https://openalex.org/W7900000116",
        "doi": "https://doi.org/10.1039/z4sm91324z",
        "publication_year": 2025
       },
       {
        "id": "https://openalex.org/W7900000117",
        "doi": "https://doi.org/10.1073/pnas.9915027122",
        "publication_year": 2025
       },
       {
        "id": "https://openalex.org/W7900000118",
        "doi": "https://doi.org/10.1039/z4sm91324z/v2/response1",
        "publication_year": 2025
       },
       {
        "id": "https://openalex.org/W7900000119",
        "doi": "https://doi.org/10.1103/aps.dfd.2024.gfm.v9991061",
        "publication_year": 2024
       },
       {
        "id": "https://openalex.org/W7900000120",
        "doi": "https://doi.org/10.1103/physrevapplied.22.994071",
        "publication_year": 2024
       }
      ]
     },
     "openalexWork": {
      "id": "https://openalex.org/W7900000102",
      "doi": "https://doi.org/10.1039/z6sm90328z",
      "authorships": [
       {
        "author_position": "first",
        "author": {
         "id": "https://openalex.org/A9900007116",
         "display_name": "Virgor Thiévrol",
         "orcid": "https://orcid.org/0000-0000-0007-1117",
         "observed_orcids": [
          "https://orcid.org/0000-0000-0007-1117"
         ]
        },
        "raw_author_name": "Virgor Thiévrol"
       },
       {
        "author_position": "middle",
        "author": {
         "id": "https://openalex.org/A9900007117",
         "display_name": "Nathar Vanorel",
         "orcid": "https://orcid.org/0000-0000-0007-1125",
         "observed_orcids": [
          "https://orcid.org/0000-0000-0007-1125"
         ]
        },
        "raw_author_name": "Nathar Vanorel"
       },
       {
        "author_position": "last",
        "author": {
         "id": "https://openalex.org/A9900007111",
         "display_name": "Aldwin Saubrel",
         "orcid": "https://orcid.org/0000-0000-0007-1029",
         "observed_orcids": [
          "https://orcid.org/0000-0000-0007-1029"
         ]
        },
        "raw_author_name": "Aldwin Saubrel"
       }
      ]
     },
     "orcidRecord": {
      "orcid-identifier": {
       "uri": "https://orcid.org/0000-0000-0007-1029",
       "path": "0000-0000-0007-1029",
       "host": "orcid.org"
      },
      "person": {
       "name": {
        "created-date": {
         "value": 1460000000000
        },
        "last-modified-date": {
         "value": 1460000000000
        },
        "given-names": {
         "value": "Aldwin"
        },
        "family-name": {
         "value": "Saubrel"
        },
        "credit-name": null,
        "source": null,
        "visibility": "public",
        "path": "0000-0000-0007-1029"
       },
       "researcher-urls": {
        "researcher-url": [
         {
          "url-name": "Group website",
          "url": {
           "value": "http://saubrellab.umd.edu/"
          }
         }
        ]
       }
      },
      "activities-summary": {
       "employments": {
        "affiliation-group": [
         {
          "summaries": [
           {
            "employment-summary": {
             "put-code": 990000074,
             "department-name": "Mechanical Engineering",
             "role-title": "Associate Professor and Marsh Faculty Fellow",
             "start-date": {
              "year": {
               "value": "2025"
              },
              "month": {
               "value": "01"
              },
              "day": null
             },
             "end-date": null,
             "organization": {
              "name": "University of Maryland, College Park",
              "address": {
               "city": "College Park",
               "region": null,
               "country": "US"
              }
             },
             "url": {
              "value": "https://enme.umd.edu/clark/faculty/9918/Alban-Saubrel"
             },
             "path": "/0000-0000-0007-1029/employment/990000074"
            }
           }
          ]
         },
         {
          "summaries": [
           {
            "employment-summary": {
             "put-code": 990000080,
             "department-name": "Mechanical Engineering",
             "role-title": "Associate Professor",
             "start-date": {
              "year": {
               "value": "2022"
              },
              "month": null,
              "day": null
             },
             "end-date": {
              "year": {
               "value": "2024"
              },
              "month": null,
              "day": null
             },
             "organization": {
              "name": "University of California, Santa Barbara",
              "address": {
               "city": "Santa Barbara",
               "region": "CA",
               "country": "US"
              }
             },
             "url": null,
             "path": "/0000-0000-0007-1029/employment/990000080"
            }
           }
          ]
         },
         {
          "summaries": [
           {
            "employment-summary": {
             "put-code": 990000029,
             "department-name": "Mechanical Engineering",
             "role-title": "Assistant Professor",
             "start-date": {
              "year": {
               "value": "2018"
              },
              "month": null,
              "day": null
             },
             "end-date": {
              "year": {
               "value": "2022"
              },
              "month": null,
              "day": null
             },
             "organization": {
              "name": "University of California Santa Barbara",
              "address": {
               "city": "Santa Barbara",
               "region": "CA",
               "country": "US"
              }
             },
             "url": null,
             "path": "/0000-0000-0007-1029/employment/990000029"
            }
           }
          ]
         },
         {
          "summaries": [
           {
            "employment-summary": {
             "put-code": 990000051,
             "department-name": "Physics",
             "role-title": "Tenured Research Scientist",
             "start-date": {
              "year": {
               "value": "2014"
              },
              "month": null,
              "day": null
             },
             "end-date": {
              "year": {
               "value": "2018"
              },
              "month": null,
              "day": null
             },
             "organization": {
              "name": "CNRS",
              "address": {
               "city": "Aubervilliers",
               "region": null,
               "country": "FR"
              }
             },
             "url": null,
             "path": "/0000-0000-0007-1029/employment/990000051"
            }
           }
          ]
         },
         {
          "summaries": [
           {
            "employment-summary": {
             "put-code": 990000098,
             "department-name": "Mechanical and Aerospace Engineering",
             "role-title": "Visiting Researcher",
             "start-date": {
              "year": {
               "value": "2014"
              },
              "month": {
               "value": "10"
              },
              "day": null
             },
             "end-date": {
              "year": {
               "value": "2016"
              },
              "month": {
               "value": "08"
              },
              "day": null
             },
             "organization": {
              "name": "New York University",
              "address": {
               "city": "New York",
               "region": "NY",
               "country": "US"
              }
             },
             "url": null,
             "path": "/0000-0000-0007-1029/employment/990000098"
            }
           }
          ]
         },
         {
          "summaries": [
           {
            "employment-summary": {
             "put-code": 990000039,
             "department-name": "Mechanical and Aerospace Engineering",
             "role-title": "Postdoctoral Researcher",
             "start-date": {
              "year": {
               "value": "2013"
              },
              "month": {
               "value": "02"
              },
              "day": null
             },
             "end-date": {
              "year": {
               "value": "2014"
              },
              "month": {
               "value": "09"
              },
              "day": null
             },
             "organization": {
              "name": "Princeton University",
              "address": {
               "city": "Princeton",
               "region": "New Jersey",
               "country": "US"
              }
             },
             "url": null,
             "path": "/0000-0000-0007-1029/employment/990000039"
            }
           }
          ]
         }
        ]
       },
       "educations": {
        "affiliation-group": [
         {
          "summaries": [
           {
            "education-summary": {
             "put-code": 990000059,
             "department-name": "Physics",
             "role-title": "PhD",
             "start-date": {
              "year": {
               "value": "2009"
              },
              "month": null,
              "day": null
             },
             "end-date": {
              "year": {
               "value": "2013"
              },
              "month": null,
              "day": null
             },
             "organization": {
              "name": "Aix-Marseille University",
              "address": {
               "city": "Marseille",
               "region": null,
               "country": "FR"
              }
             },
             "url": null,
             "path": "/0000-0000-0007-1029/education/990000059"
            }
           }
          ]
         },
         {
          "summaries": [
           {
            "education-summary": {
             "put-code": 990000054,
             "department-name": "Physics",
             "role-title": "MS",
             "start-date": {
              "year": {
               "value": "2007"
              },
              "month": null,
              "day": null
             },
             "end-date": {
              "year": {
               "value": "2009"
              },
              "month": null,
              "day": null
             },
             "organization": {
              "name": "École Normale Supérieure de Lyon",
              "address": {
               "city": "Lyon",
               "region": null,
               "country": "FR"
              }
             },
             "url": null,
             "path": "/0000-0000-0007-1029/education/990000054"
            }
           }
          ]
         },
         {
          "summaries": [
           {
            "education-summary": {
             "put-code": 990000049,
             "department-name": "Physics",
             "role-title": "BS",
             "start-date": {
              "year": {
               "value": "2006"
              },
              "month": null,
              "day": null
             },
             "end-date": {
              "year": {
               "value": "2007"
              },
              "month": null,
              "day": null
             },
             "organization": {
              "name": "École Normale Supérieure de Lyon",
              "address": {
               "city": "Lyon",
               "region": null,
               "country": "FR"
              }
             },
             "url": null,
             "path": "/0000-0000-0007-1029/education/990000049"
            }
           }
          ]
         }
        ]
       },
       "qualifications": {
        "affiliation-group": []
       }
      }
     },
     "thesesSearch": {
      "totalHits": 2,
      "took": 8,
      "personnes": [
       {
        "id": "90007101X",
        "nom": "Saubrel",
        "prenom": "Aldwin",
        "roles": {
         "Auteur / Autrice": 1,
         "Rapporteur / Rapporteuse": 1,
         "Directeur / Directrice": 2,
         "Examinateur / Examinatrice": 2
        },
        "theses": [
         "2013AIXM9903",
         "2021REN1S999",
         "2018SORU9930",
         "2019SORU9931",
         "2021AIXM9915",
         "2022AGRO9929"
        ],
        "disciplines": [
         "Mécanique et Physique des Fluides",
         "Physique",
         "Physique et chimie des matériaux"
        ],
        "etablissements": [
         "Aix-Marseille",
         "Sorbonne université",
         "Rennes 1"
        ],
        "has_idref": true
       },
       {
        "id": "1LGMAaIBJ3SVlNH5l8H2",
        "nom": "Saubrel",
        "prenom": "Aldwin",
        "roles": {
         "Examinateur / Examinatrice": 1
        },
        "theses": [
         "s361322"
        ],
        "disciplines": [
         "Sciences de l'Univers"
        ],
        "etablissements": [
         "Orléans"
        ],
        "has_idref": false
       }
      ]
     },
     "thesesPerson": {
      "id": "90007101X",
      "nom": "Saubrel",
      "prenom": "Aldwin",
      "roles": {
       "Auteur / Autrice": 1,
       "Rapporteur / Rapporteuse": 1,
       "Directeur / Directrice": 2,
       "Examinateur / Examinatrice": 2
      },
      "has_idref": true,
      "theses": {
       "Auteur / Autrice": [
        {
         "id": "2013AIXM9903",
         "role": "Auteur / Autrice",
         "titre": "Forçage inventé d'écoulements en rotation : vents imaginaires, ondes de papier et instabilités.",
         "titres": {
          "fr": "Forçage inventé d'écoulements en rotation : vents imaginaires, ondes de papier et instabilités."
         },
         "sujets": {
          "en": [
           "Rotating flow",
           "Harmonic forcing",
           "Libration",
           "Tides",
           "Precession",
           "Inertial waves",
           "Instabilities",
           "Zonal flow",
           "Ekman layers"
          ],
          "fr": [
           "Écoulements en rotation",
           "Forcage harmonique",
           "Libration",
           "Marées",
           "Précession",
           "Ondes inertielles",
           "Instabilités",
           "Écoulement zonal",
           "Couches d'Ekman"
          ]
         },
         "discipline": "Mécanique et Physique des Fluides",
         "resumes": null,
         "status": "soutenue",
         "source": "star",
         "auteurs": [
          {
           "id": "90007101X",
           "nom": "Saubrel",
           "prenom": "Aldwin",
           "has_idref": true
          }
         ],
         "directeurs": [
          {
           "id": "900071044",
           "nom": "Le Dizèrn",
           "prenom": "Stévane",
           "has_idref": true
          },
          {
           "id": "900071036",
           "nom": "Le Barvel",
           "prenom": "Mikhel",
           "has_idref": true
          }
         ],
         "sujets_rameau": [
          {
           "ppn": "900071087",
           "libelle": "Dynamique des fluides"
          },
          {
           "ppn": "900071095",
           "libelle": "Mouvement rotatoire"
          }
         ],
         "date_soutenance": "2013-02-01",
         "date_inscription": null,
         "etablissement_soutenance": {
          "ppn": "15863621X",
          "nom": "Aix-Marseille",
          "type": null
         },
         "etablissements_cotutelle": []
        }
       ],
       "Directeur / Directrice": [
        {
         "id": "2019SORU9931",
         "role": "Directeur / Directrice",
         "titre": "Hydrodynamique des films liquides imaginaires",
         "titres": {
          "en": "Hydrodynamics of heterogeneous liquid films",
          "fr": "Hydrodynamique des films liquides imaginaires"
         },
         "sujets": {
          "en": [
           "Liquid film",
           "Marangoni stress",
           "Evaporation",
           "Theory",
           "Instability",
           "Bubble"
          ],
          "fr": [
           "Film liquide",
           "Contrainte Marangoni",
           "Évaporation",
           "Théorie de la lubrification",
           "Instabilité",
           "Bulle"
          ]
         },
         "discipline": "Hydrodynamique",
         "resumes": null,
         "status": "soutenue",
         "source": "star",
         "auteurs": [
          {
           "id": "900071052",
           "nom": "Maudelin-Gallot de Sudrelant",
           "prenom": "Quentel",
           "has_idref": true
          }
         ],
         "directeurs": [
          {
           "id": "900071109",
           "nom": "Antkorel",
           "prenom": "Arnel",
           "has_idref": true
          },
          {
           "id": "90007101X",
           "nom": "Saubrel",
           "prenom": "Aldwin",
           "has_idref": true
          }
         ],
         "sujets_rameau": [
          {
           "ppn": "900071117",
           "libelle": "Films liquides (physique)"
          },
          {
           "ppn": "900071125",
           "libelle": "Lubrification hydrodynamique"
          },
          {
           "ppn": "900071133",
           "libelle": "Évaporation"
          },
          {
           "ppn": "900071141",
           "libelle": "Surfaces (physique)"
          }
         ],
         "date_soutenance": "2019-12-20",
         "date_inscription": null,
         "etablissement_soutenance": {
          "ppn": "90007115X",
          "nom": "Sorbonne université",
          "type": null
         },
         "etablissements_cotutelle": []
        }
       ]
      }
     },
     // www.idref.fr/90007101X.json, recorded 2026-12-22, trimmed.
     "idref": {"record": {"controlfield": [{"tag": "001", "content": "90007101X"}], "datafield": [{"ind2": " ", "ind1": " ", "subfield": [{"code": "a", "content": "0000-0000-0007-1029"}, {"code": 2, "content": "ORCID"}, {"code": "d", "content": 20180320}], "tag": "035"}, {"ind2": " ", "ind1": " ", "subfield": [{"code": "a", "content": "http://viaf.org/viaf/900071168"}, {"code": 2, "content": "VIAF"}, {"code": "C", "content": "VIAF"}, {"code": "d", "content": 20200302}], "tag": "035"}, {"ind2": " ", "ind1": " ", "subfield": [{"code": "a", "content": 36500000001}, {"code": 2, "content": "SCOPUSID"}, {"code": "C", "content": "ABES"}, {"code": "d", "content": 20240912}], "tag": "035"}, {"ind2": " ", "ind1": " ", "subfield": [{"code": "a", "content": "saubrel.aldwin"}, {"code": 2, "content": "ZBMATH"}, {"code": "C", "content": "WIKIDATA"}, {"code": "d", "content": 20241209}], "tag": "035"}, {"ind2": " ", "ind1": " ", "subfield": [{"code": "a", "content": "https://www.wikidata.org/wiki/Q999007115"}, {"code": 2, "content": "WIKIDATA"}, {"code": "C", "content": "WIKIDATA"}, {"code": "d", "content": 20241209}], "tag": "035"}, {"ind2": " ", "ind1": " ", "subfield": {"code": "a", "content": "FR"}, "tag": 102}, {"ind2": " ", "ind1": " ", "subfield": {"code": "a", "content": "19XX"}, "tag": 103}, {"ind2": 1, "ind1": " ", "subfield": [{"code": 7, "content": "ba0yba0y"}, {"code": 9, "content": 0}, {"code": "a", "content": "Saubrel"}, {"code": "b", "content": "Aldwin"}, {"code": "f", "content": "19..-...."}], "tag": 200}, {"ind2": " ", "ind1": " ", "subfield": [{"code": 7, "content": "ba0yba0y"}, {"code": "a", "content": "Ancien élève de l'Ecole normale supérieure de Lyon"}], "tag": 340}, {"ind2": " ", "ind1": " ", "subfield": [{"code": 7, "content": "ba0yba0y"}, {"code": "a", "content": "Professeur associé en génie mécanique à l'université de Santa Barbara (Etats-Unis) depuis septembre 2018"}], "tag": 340}]}}
    };

    // Wikidata, the QLever mirror's answer (2026-11-22) to the people query by
    // Aldwin Saubrel's ORCID iD: his item, its IdRef id, one doctoral advisor
    // (P184) with that advisor's ids.
    const FXWD = {"head":{"vars":["p","pIdref","pOa","rel","o","oLabel","oOrcid","oIdref","oOa"]},"results":{"bindings":[{"p":{"type":"uri","value":"http://www.wikidata.org/entity/Q999007115"},"pIdref":{"type":"literal","value":"90007101X"},"rel":{"type":"uri","value":"http://www.wikidata.org/prop/direct/P184"},"o":{"type":"uri","value":"http://www.wikidata.org/entity/Q999007116"},"oLabel":{"type":"literal","value":"Mikhel Le Barvel","xml:lang":"en"},"oOrcid":{"type":"literal","value":"0000-0000-0007-1133"},"oIdref":{"type":"literal","value":"900071036"}}]}};
    // The works list was recorded with ids, DOIs and years only; a title for
    // two of them, so the rows read as the tab shows them.
    FX.openalexWorks.results[1].display_name = "Drops on a fibre (WV-TEST)";
    FX.openalexWorks.results[0].display_name = "A paper not in the library (WV-TEST)";
    // Their types and citations, in the shapes OpenAlex gave on 2026-11-25
    // (`type`, `primary_location.source.type`, `biblio`; an article number in
    // both page fields, a preprint in a repository with no biblio).
    Object.assign(FX.openalexWorks.results[0], { type: "article", primary_location: { source: { display_name: "Journal of Computational Physics", type: "journal" } },
        biblio: { volume: "530", issue: "2", first_page: "115533", last_page: "115533" } });
    Object.assign(FX.openalexWorks.results[1], { type: "article", primary_location: { source: { display_name: "Soft Matter", type: "journal" } },
        biblio: { volume: "22", issue: null, first_page: "101", last_page: "110" } });
    Object.assign(FX.openalexWorks.results[2], { type: "preprint", primary_location: { source: { display_name: "arXiv", type: "repository" } },
        biblio: { volume: null, issue: null, first_page: null, last_page: null } });

    const clone = (x) => JSON.parse(JSON.stringify(x));
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    /** The mocked services: what each request gets, by its URL. */
    const answer = (url) => {
        const err = (status) => { const e = /** @type {any} */ (new Error("HTTP " + status)); e.status = status; return e; };
        if (url.startsWith("https://api.openalex.org/authors/A9900007111") || url.startsWith("https://api.openalex.org/authors/orcid:0000-0000-0007-1029")) return clone(FX.openalexAuthor);
        if (url.startsWith("https://api.openalex.org/authors/A9900007102")) return clone(FX.openalexSearchLostrel.results[0]);
        if (url.startsWith("https://api.openalex.org/authors?search=")) return /Lostrel/.test(decodeURIComponent(url)) ? clone(FX.openalexSearchLostrel) : /Saubrel/.test(decodeURIComponent(url)) ? clone(FX.openalexSearchSaubrel) : { meta: { count: 0 }, results: [] };
        if (url.startsWith("https://api.openalex.org/works/doi:10.1039/z6sm90328z")) return clone(FX.openalexWork);
        if (url.startsWith("https://api.openalex.org/works/doi:")) throw err(404);
        if (url.startsWith("https://api.openalex.org/works?filter=author.id:A9900007111")) return clone(FX.openalexWorks);
        if (url.startsWith("https://api.openalex.org/works?filter=author.id:")) return { meta: { count: 0 }, results: [] };
        if (url.startsWith("https://api.openalex.org/awards?")) return { results: [] };
        if (url === "https://pub.orcid.org/v3.0/0000-0000-0007-1029/record") { if (over.failORCID) throw err(503); return clone(FX.orcidRecord); }
        if (url.startsWith("https://pub.orcid.org/")) throw err(503);
        if (url.startsWith("https://inspirehep.net/api/authors?")) return { hits: { total: 0, hits: [] } };
        if (url.startsWith("https://tabular-api.data.gouv.fr/")) return { data: [], meta: { total: 0 } };
        if (url.startsWith("https://www.ebi.ac.uk/europepmc/")) return { hitCount: 0, resultList: { result: [] } };
        if (url.startsWith("https://theses.fr/api/v1/personnes/recherche/")) return /Saubrel/.test(decodeURIComponent(url)) ? clone(FX.thesesSearch) : { totalHits: 0, personnes: [] };
        if (url === "https://theses.fr/api/v1/personnes/personne/90007101X") return clone(over.theses || FX.thesesPerson);
        // HAL's author reference (ids140), as it answered for this iD on 2026-12-22.
        if (url.startsWith("https://api.archives-ouvertes.fr/ref/author/")) return { response: { numFound: 1, docs: [{ fullName_s: "Aldwin Saubrel", idHal_s: "aldwin-saubrel", orcidId_s: ["https://orcid.org/0000-0000-0007-1029"] }] } };
        if (url === "https://www.idref.fr/services/id2idref/0000-0000-0007-1029&format=text/json") return { sudoc: { query: { identifiant: "0000-0000-0007-1029", result: { ppn: "90007101X" } } } };
        if (url.startsWith("https://www.idref.fr/services/id2idref/")) return { sudoc: null };
        if (url === "https://www.idref.fr/90007101X.json") return clone(FX.idref);
        if (url.startsWith("https://query.wikidata.org/sparql")) { if (over.failWDQS) throw err(429); return clone(FXWD); }
        if (url.startsWith("https://qlever.dev/api/wikidata")) return /0000-0000-0007-1029|Q999007115/.test(decodeURIComponent(url)) ? clone(FXWD) : { head: {}, results: { bindings: [] } };
        throw err(404);
    };

    const ppTab = () => ZT._tabs.find(t => String(t.type).startsWith("wvpeople")) || null;
    const root = () => wv._wvPeopleRootOf(win);
    const q = (sel) => { const r = root(); return r ? r.querySelector(sel) : null; };
    const qa = (sel) => { const r = root(); return r ? Array.from(r.querySelectorAll(sel)) : []; };
    const recOf = (last) => wv._wvPeopleAllSync().find(r => r.last === last) || null;
    const linesOf = (rec, fact) => rec.lines.filter(l => l.fact === fact);
    const valRow = (fact, value) => q("[data-wv-pp-fact='" + fact + "'] .wv-pp-val[data-value=\"" + value + "\"]");
    const infoBox = () => doc.querySelector("#zotero-item-pane info-box");
    const rowOf = (last) => {
        const box = infoBox();
        if (!box) return null;
        for (const cv of box.querySelectorAll(".creator-type-value")) {
            const inp = cv.querySelector(".creator-last-name");
            const v = inp && (inp.value != null ? inp.value : inp.getAttribute("value"));
            if (String(v || "") === last) return cv;
        }
        return null;
    };
    const open = (p) => !!(p && (p.state === "open" || p.state === "showing"));
    const counts = async () => {
        const n = (sql) => Zotero.DB.valueQueryAsync(sql);
        return [await n("SELECT COUNT(*) FROM items"), await n("SELECT COUNT(*) FROM itemNotes"), await n("SELECT COUNT(*) FROM collections"), await n("SELECT COUNT(*) FROM itemData")].join("/");
    };
    const notBusy = () => !(wv._wvPeopleBusy && wv._wvPeopleBusy.size);
    const storePath = () => PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people.json");
    const readStore = async () => { try { return JSON.parse(await IOUtils.readUTF8(storePath())); } catch (e) { return null; } };
    let launched = [];

    let A = null, B = null, libCounts = "";   // A: Saubrel (with the DOI of one of his papers), B: Lostrel (no DOI)

    before(async function () {
        wv = wvT.plugin();
        if (!wv) wvT.absent("plugin");
        lib = wvT.lib();
        if (!lib || typeof lib.wvPpMerge !== "function") wvT.absent("Zotero.Weavero.lib.wvPpMerge");
        for (const m of ["_wvPeopleAddFromItem", "_wvPeopleRefresh", "_wvPeopleTabOpen", "_wvPeopleGet", "_wvPeopleBuild", "_wvPeopleLoad", "_wvPeopleAllSync"]) wvT.method(m);
        win = Zotero.getMainWindow(); doc = win.document; ZT = win.Zotero_Tabs;
        assert.isOk(FX && FX.orcidRecord, "the recorded answers are in the spec");
        // A clean People store for this suite.
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        // No request leaves the runner. The runner's own reporter posts to the
        // scaffold on localhost through this same function: that one passes.
        origHttp = Zotero.HTTP.request;
        const orig = origHttp;
        Zotero.HTTP.request = function (_method, url) {
            const u = String(url);
            if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(u)) return orig.apply(this, arguments);
            httpCalls.push(u);
            return Promise.reject(new Error("the People spec refuses the network"));
        };
        wv._wvPeopleGet = async (url) => { calls.push(String(url)); if (over.slow) await sleep(over.slow); return answer(String(url)); };
        wv._launchURL = (u) => { launched.push(String(u)); };
        A = await wvT.createItem("journalArticle", { title: "WV-TEST People: drops on a fibre", DOI: "10.1039/Z6SM90328Z" });
        A.setCreators([
            { firstName: "Aldwin", lastName: "Saubrel", creatorType: "author" },
            { firstName: "Virgor", lastName: "Thiévrol", creatorType: "author" },
        ]);
        await A.saveTx();
        B = await wvT.createItem("journalArticle", { title: "WV-TEST People: bubbles" });
        B.setCreators([{ firstName: "Dorvin", lastName: "Lostrel", creatorType: "author" }]);
        await B.saveTx();
        made.items.push(A, B);
        libCounts = await counts();
    });

    after(async function () {
        try { wv._wvLtDestroy(); } catch (e) {}
        try { if (wv._wvPpBuild) wv._wvPpBuild.stop = true; } catch (e) {}
        try { delete wv._wvPeopleGet; } catch (e) {}
        try { delete wv._launchURL; } catch (e) {}
        if (origHttp) Zotero.HTTP.request = origHttp;
        try { wv._wvPeopleTabClose(win); } catch (e) {}
        try { for (const r of wv._wvPeopleAllSync().slice()) await wv._wvPeopleRemove(r.id); } catch (e) {}
        try { await IOUtils.remove(storePath(), { ignoreAbsent: true }); } catch (e) {}
        try { await IOUtils.remove(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people-cache"), { recursive: true, ignoreAbsent: true }); } catch (e) {}
        wv._wvPeopleDB = null;
        await wvT.erase(...made.items);
        try { ZT.select(ZT._tabs.find(t => String(t.type).startsWith("library")).id); } catch (e) {}
        // The chip clicked last is saved (people3): back to the default for the specs after.
        for (const k of ["people.sort", "people.show", "people.filters"]) { try { Zotero.Prefs.clear("weavero." + k); } catch (e) {} }
    });

    // MJT 2026-11-23: his record "A. L. Yarvell" (variant "Alaric L. Yarvell" from the
    // sources) and the author "Yarvell, Alaric L." of one of his books: the author's
    // menu showed Add beside Show. A variant that fits EXACTLY makes the match exact
    // even when the record's own name fits by initials only; Add then stays hidden.
    it("an author matches a record exactly through one of its variants, even when the record's own name fits by initials only", function () {
        wvT.method("_wvPeopleFindByName");
        const rec = lib.wvPpNewRecord("p-yarin", "Yarvell", "A. L.");
        // No bare-initial variant ("A Yarvell" would fit the author "A." exactly).
        rec.variants = ["Alaric L. Yarvell", "Alaric Yarvell"];
        const other = lib.wvPpNewRecord("p-other", "Yarvell", "B.");
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleAllSync");
        const orig = wv._wvPeopleAllSync;
        wv._wvPeopleAllSync = () => [rec, other];
        try {
            const full = wv._wvPeopleFindByName("Yarvell", "Alaric L.");
            assert.deepEqual(full.map(m => [m.rec.id, m.match]), [["p-yarin", "exact"]], "the full name fits the variant exactly");
            const ini = wv._wvPeopleFindByName("Yarvell", "A.");
            assert.deepEqual(ini.map(m => [m.rec.id, m.match]), [["p-yarin", "initials"]], "initials alone stay an initials fit");
        }
        finally { if (own) wv._wvPeopleAllSync = orig; else delete wv._wvPeopleAllSync; }
    });

    // ---- the record ----------------------------------------------------------------

    it("the record: sources side by side; Keep survives a Refresh; a later conflicting value comes as an alternative marked new; Reject never comes back; Edit is the user's own value", function () {
        const rec = lib.wvPpNewRecord("p-test", "Saubrel", "Aldwin");
        const inc = [
            { fact: "phd.institution", value: "Aix-Marseille University", source: "orcid", url: "https://orcid.org/0000-0000-0007-1029" },
            { fact: "phd.institution", value: "Aix-Marseille", source: "thesesfr", url: "https://theses.fr/90007101X" },
            { fact: "phd.year", value: "2013", source: "orcid" },
            { fact: "phd.year", value: "2013", source: "thesesfr" },
        ];
        assert.equal(lib.wvPpMerge(rec, clone(inc), "2026-11-22"), 4, "four lines in");
        assert.isTrue(rec.lines.every(l => !l.isNew), "values fetched together are never new to each other");
        let s = lib.wvPpShown(rec, "phd.institution");
        assert.deepEqual([s[0].value, s[0].why, s[0].source, s[0].conflict, s[0].values], ["Aix-Marseille", "confirmed", "thesesfr", true, 2], "no choice: theses.fr first for a PhD; marked");
        const y = lib.wvPpShown(rec, "phd.year");
        assert.isFalse(y[0].conflict, "two sources that agree are no conflict");
        assert.deepEqual(y[0].sources.slice().sort(), ["orcid", "thesesfr"], "the sources that agree");
        assert.isTrue(lib.wvPpAct(rec, "phd.institution", "Aix-Marseille University", "keep"));
        s = lib.wvPpShown(rec, "phd.institution");
        assert.deepEqual([s[0].value, s[0].why, s[0].conflict], ["Aix-Marseille University", "chosen", false]);
        const th = () => rec.lines.find(l => l.fact === "phd.institution" && l.source === "thesesfr");
        assert.equal(th().status, "alternative", "the other value kept, as an alternative");
        assert.equal(lib.wvPpMerge(rec, clone(inc), "2026-11-23"), 0, "a Refresh with the same answers: nothing new");
        assert.equal(rec.lines.find(l => l.fact === "phd.institution" && l.source === "orcid").status, "chosen", "the choice stays");
        assert.equal(th().date, "2026-11-23", "the fetch date follows the last fetch");
        assert.equal(lib.wvPpMerge(rec, [{ fact: "phd.institution", value: "Université d'Aix-Marseille", source: "openalex" }], "2026-11-24"), 1);
        const nl = rec.lines.find(l => l.source === "openalex");
        assert.deepEqual([nl.status, nl.isNew], ["alternative", true], "an alternative, marked new");
        lib.wvPpAct(rec, "phd.year", "2013", "reject");
        lib.wvPpMerge(rec, [{ fact: "phd.year", value: "2013", source: "wikidata" }], "2026-11-25");
        assert.isTrue(rec.lines.filter(l => l.fact === "phd.year").every(l => l.status === "rejected"), "every line of the rejected value");
        assert.deepEqual(lib.wvPpShown(rec, "phd.year"), [], "nothing shown");
        assert.isTrue(lib.wvPpEdit(rec, "phd.year", "2014", "2026-11-25"));
        const mine = rec.lines.find(l => l.fact === "phd.year" && l.source === "me");
        assert.deepEqual([mine.value, mine.status], ["2014", "chosen"], "Edit: the user's own value, kept");
        assert.equal(lib.wvPpShown(rec, "phd.year")[0].value, "2014");
        assert.equal(rec.lines.filter(l => l.fact === "phd.institution").length, 3, "nothing ever deleted");
        // A record read back from people.json, its fields made whole.
        const back = lib.wvPpNormalizeRecord(JSON.parse(JSON.stringify(rec)));
        assert.deepEqual(back.lines.map(l => l.fact + "|" + l.value + "|" + l.source + "|" + l.status), rec.lines.map(l => l.fact + "|" + l.value + "|" + l.source + "|" + l.status));
        assert.isNull(lib.wvPpNormalizeRecord({ last: "x" }), "no id: not a record");
    });

    it("the recorded answers read into lines: OpenAlex, ORCID, theses.fr with its advisors and students, IdRef, Wikidata's advisor with his ids, the works, the homonyms, the followed lists", function () {
        const oa = lib.wvPpFromOpenAlexAuthor(clone(FX.openalexAuthor));
        assert.deepEqual(oa.lines.filter(l => l.fact === "openalex").map(l => l.value), ["A9900007111"]);
        assert.deepEqual(oa.lines.filter(l => l.fact === "institution").map(l => l.value + " (" + l.years + ")"),
            ["University of California, Santa Barbara (2018–2026)", "University of Maryland, College Park (2023–2026)"]);
        assert.include(oa.names, "Saubrel, Aldwin", "the names OpenAlex knows him by");
        const orc = lib.wvPpFromOrcid(clone(FX.orcidRecord), "0000-0000-0007-1029");
        const of = (fact) => orc.filter(l => l.fact === fact).map(l => l.value + (l.years ? " (" + l.years + ")" : ""));
        assert.deepEqual(of("position"), ["Associate Professor and Marsh Faculty Fellow (2025–)"], "the current employment only");
        assert.deepEqual(of("phd.institution"), ["Aix-Marseille University"]);
        assert.isTrue(orc.every(l => l.status === "confirmed"));
        assert.deepEqual(lib.wvPpFromIdref(clone(FX.idref), "90007101X").map(l => [l.fact, l.value, l.years || "", l.status]), [["idref", "90007101X", "", "confirmed"], ["orcid", "0000-0000-0007-1029", "", "confirmed"],
            ["wikidata", "Q999007115", "", "confirmed"], ["scopus", "36500000001", "", "confirmed"], ["zbmath", "saubrel.aldwin", "", "confirmed"],
            ["position", "Professeur associé en génie mécanique à l'université de Santa Barbara (Etats-Unis)", "2018–", "suggested"]]);
        const th = lib.wvPpFromThesesPerson(clone(FX.thesesPerson), "90007101X");
        const adv = th.filter(l => l.fact === "link.advisor");
        assert.deepEqual(adv.map(l => [l.value, l.ref && l.ref.idref, l.years]), [["Stévane Le Dizèrn", "900071044", "2013"], ["Mikhel Le Barvel", "900071036", "2013"]], "the advisors, with their IdRef ids");
        const stu = th.filter(l => l.fact === "link.student");
        assert.deepEqual(stu.map(l => [l.value, l.ref && l.ref.idref, l.years]), [["Quentel Maudelin-Gallot de Sudrelant", "900071052", "2019"]], "a thesis he supervised: its author");
        assert.deepEqual(th.filter(l => l.fact === "phd.year").map(l => l.value), ["2013"]);
        const q1 = lib.wvPpWikidataQuery({ orcid: "0000-0000-0007-1029" });
        assert.include(q1, "wdt:P496 \"0000-0000-0007-1029\"");
        assert.include(q1, "wdt:P184 wdt:P185", "advisors and students");
        assert.include(lib.wvPpWikidataQuery({ qid: "Q999007115" }), "VALUES ?p { wd:Q999007115 }");
        assert.isNull(lib.wvPpWikidataQuery({}), "no id, no query: never a name");
        const wd = lib.wvPpFromWikidata(clone(FXWD));
        assert.equal(wd.qid, "Q999007115");
        const wadv = wd.lines.filter(l => l.fact === "link.advisor");
        assert.deepEqual(wadv.map(l => [l.value, l.ref.wikidata, l.ref.orcid, l.ref.idref, l.status]), [["Mikhel Le Barvel", "Q999007116", "0000-0000-0007-1133", "900071036", "suggested"]]);
        assert.deepEqual(wd.lines.filter(l => l.fact === "idref").map(l => l.value), ["90007101X"]);
        assert.isNull(lib.wvPpFromWikidata({ results: { bindings: [] } }), "no item");
        const works = lib.wvPpWorks(clone(FX.openalexWorks));
        assert.equal(works[1].doi, "10.1039/z6sm90328z");
        assert.equal(works[1].title, "Drops on a fibre (WV-TEST)");
        assert.deepEqual([works[0].type, works[0].volume, works[0].issue, works[0].pages], ["journalArticle", "530", "2", "115533"], "an article number once");
        assert.deepEqual([works[1].pages, works[2].type, works[2].pages], ["101–110", "preprint", undefined], "a page range; a preprint without biblio");
        assert.equal(works[3].type, undefined, "no type given: none");
        assert.deepEqual(["article|conference", "article|repository", "conference-abstract|", "book-chapter|ebook%20platform", "dissertation|", "other|", "something-new|journal"]
            .map(s => lib.wvPpWorkItemType(s.split("|")[0], s.split("|")[1])),
            ["conferencePaper", "preprint", "conferencePaper", "bookSection", "thesis", "document", "document"], "OpenAlex types to Zotero's");
        assert.include(lib.WV_PP_API.openalexWorks(["A1"]), "type,biblio", "the works request asks for them");
        const cands = lib.wvPpCandidates(clone(FX.openalexSearchLostrel));
        assert.equal(cands.length, 5, "five profiles carry the name");
        const au = lib.wvPpAuthorOfWork(clone(FX.openalexWork), "Saubrel", "Aldwin");
        assert.deepEqual([au && au.id, au && au.orcid], ["A9900007111", "0000-0000-0007-1029"], "the author of this paper");
        const fileOf = (format) => ({ format, followed_authors: [
            { name: "Aldwin Saubrel", openalex: ["A9900007111"], confidence: "high", enabled: true },
            { name: "Someone Disabled", openalex: ["A5000000009"], enabled: false },
        ] });
        // An alerts file, whatever tool stamped it ("<tool>/alerts/1" or "alerts/1").
        for (const format of ["example-tool/alerts/1", "alerts/1"]) {
            const fe = lib.wvPpFollowEntries(fileOf(format), ["Lostrel, Dorvin", "Aldwin Saubrel"]);
            assert.deepEqual(fe.map(e => [e.last, e.first, e.openalex.join()]), [["Saubrel", "Aldwin", "A9900007111"], ["Lostrel", "Dorvin", ""]], format + ": enabled entries with their ids, then Feeds' own names once");
        }
        // Another stamp: not an alerts file, Feeds' own names only.
        assert.deepEqual(lib.wvPpFollowEntries(fileOf("something/else/2"), ["Lostrel, Dorvin"]).map(e => [e.last, e.first, e.openalex.join()]), [["Lostrel", "Dorvin", ""]], "a file of another stamp is not read");
        assert.deepEqual([lib.wvPpSplitName("Stévane Le Dizèrn"), lib.wvPpSplitName("Johannes Diderik van der Waals"), lib.wvPpSplitName("Saubrel, Aldwin")],
            [{ last: "Le Dizèrn", first: "Stévane" }, { last: "van der Waals", first: "Johannes Diderik" }, { last: "Saubrel", first: "Aldwin" }], "names with particles");
    });

    // ---- the People tab ------------------------------------------------------------

    it("Add to People on an author (right-click) makes a record in people.json, opens the People tab on it and looks them up: through this paper, every source side by side, the sources that agree marked -- and nothing in any library", async function () {
        await win.ZoteroPane.selectItem(A.id);
        assert.ok(await wvT.waitFor(() => rowOf("Saubrel"), 15000, 100), "Saubrel's row");
        const cv = rowOf("Saubrel");
        const r = cv.getBoundingClientRect();
        calls.length = 0;
        cv.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2,
            screenX: Math.round(win.mozInnerScreenX + r.left + 20), screenY: Math.round(win.mozInnerScreenY + r.top + 5) }));
        const pop = () => doc.getElementById("zotero-creator-transform-menu");
        assert.ok(await wvT.waitFor(() => open(pop()), 5000, 50), "Zotero's author menu");
        const item = (act) => pop().querySelector("[data-wv-people-act='" + act + "']");
        assert.ok(await wvT.waitFor(() => item("add") && !item("add").hidden, 5000, 50), "Add to People");
        assert.isTrue(!item("show") || item("show").hidden, "no Show in People yet");
        assert.isFalse(item("add").classList.contains("menuitem-iconic"), "no icon slot, as Zotero's own entries of this menu");
        item("add").doCommand();
        try { pop().hidePopup(); } catch (e) {}
        assert.ok(await wvT.waitFor(() => recOf("Saubrel"), 8000, 50), "a record");
        const rec = recOf("Saubrel");
        assert.ok(await wvT.waitFor(() => ppTab() && ZT.selectedID === ppTab().id, 5000, 50), "the People tab, selected");
        assert.ok(await wvT.waitFor(() => q("[data-wv-pp-record='" + rec.id + "']"), 5000, 50), "on the new record");
        assert.ok(await wvT.waitFor(() => notBusy() && linesOf(rec, "phd.year").length, 20000, 100), "looked up: " + JSON.stringify(calls));
        assert.deepEqual([rec.check, rec.followed, rec.from && rec.from.key, rec.from && rec.from.doi], [true, false, A.key, "10.1039/z6sm90328z"], "To check; the item it came from");
        // The requests: the paper's authorship first, then by ids.
        assert.equal(calls[0], "https://api.openalex.org/works/doi:10.1039/z6sm90328z?select=id,doi,authorships", "the paper first");
        for (const u of ["https://api.openalex.org/authors/A9900007111", "https://api.openalex.org/works?filter=author.id:A9900007111",
            "https://pub.orcid.org/v3.0/0000-0000-0007-1029/record", "https://www.idref.fr/services/id2idref/0000-0000-0007-1029&format=text/json", "https://www.idref.fr/90007101X.json",
            "https://theses.fr/api/v1/personnes/personne/90007101X", "https://query.wikidata.org/sparql", "https://qlever.dev/api/wikidata"]) {
            assert.isOk(calls.find(c => c.startsWith(u)), "asked " + u);
        }
        assert.isFalse(calls.some(c => /authors\?search=/.test(c)), "no name search: an id was known through the paper");
        for (const c of calls) {
            assert.notMatch(c, /mailto|api_key|email/i, "a request carries nothing of the user's: " + c);
            assert.match(c, /^https:\/\/(api\.openalex\.org|pub\.orcid\.org|theses\.fr|www\.idref\.fr|api\.archives-ouvertes\.fr|api\.zbmath\.org|www\.ebi\.ac\.uk|inspirehep\.net|tabular-api\.data\.gouv\.fr|query\.wikidata\.org|qlever\.dev)\//, "a public API: " + c);
        }
        assert.deepEqual(httpCalls.filter(u => /openalex|orcid|theses\.fr|idref|archives-ouvertes|zbmath|ebi\.ac|inspirehep|data\.gouv|wikidata|qlever/i.test(u)), [], "no real request");
        const L = (fact) => linesOf(rec, fact).map(l => [l.value, l.source, l.status].join(" | ")).sort();
        const want = (fact, lines) => assert.deepEqual(L(fact), lines.slice().sort(), fact + ": " + JSON.stringify(L(fact)));
        want("phd.institution", ["Aix-Marseille | thesesfr | confirmed", "Aix-Marseille University | orcid | confirmed"]);
        want("phd.year", ["2013 | orcid | confirmed", "2013 | thesesfr | confirmed"]);
        want("wikidata", ["Q999007115 | idref | confirmed", "Q999007115 | wikidata | suggested"]);
        want("link.advisor", ["Mikhel Le Barvel | thesesfr | confirmed", "Mikhel Le Barvel | wikidata | suggested", "Stévane Le Dizèrn | thesesfr | confirmed"]);
        want("link.student", ["Quentel Maudelin-Gallot de Sudrelant | thesesfr | confirmed"]);
        // people4: OpenAlex's names are forms of the name ("name.other"), no longer `variants`.
        assert.isAbove(linesOf(rec, "name.other").filter(l => l.source === "openalex").length, 0, "the other forms of the name OpenAlex knows");
        // The tab, in its edit mode (MJT 2026-11-26: the sources are the edit mode's): each
        // fact's values side by side, each with its sources.
        wv._wvPeopleTabOpen(win, { personID: rec.id, edit: true });
        assert.ok(await wvT.waitFor(() => valRow("phd.year", "2013") && q("[data-wv-pp-mode='edit']"), 5000, 50), "drawn again with the facts");
        assert.equal(qa("[data-wv-pp-fact='phd.institution'] .wv-pp-val").length, 2, "the two PhD institutions side by side");
        assert.ok(q("[data-wv-pp-fact='phd.institution'] [data-wv-pp-conflict]"), "the PhD institution's sources disagree: marked");
        const yr = valRow("phd.year", "2013");
        assert.deepEqual(Array.from(yr.querySelectorAll(".wv-pp-src")).map(c => c.getAttribute("data-source")).sort(), ["orcid", "thesesfr"], "each source of the value");
        assert.ok(yr.querySelector("[data-wv-pp-agree='2']"), "two sources agree: marked");
        assert.ok(valRow("link.advisor", "Mikhel Le Barvel").querySelector("[data-wv-pp-agree='2']"), "theses.fr and Wikidata name the same advisor (his IdRef id): one row, two sources");
        assert.ok(valRow("orcid", "0000-0000-0007-1029").querySelector(".wv-pp-vtext[data-wv-url='https://orcid.org/0000-0000-0007-1029']"), "an id links to its record");
        // On disk, in Weavero's data folder.
        const disk = await readStore();
        assert.ok(disk && disk.people.some(p => p.id === rec.id && p.lines.length === rec.lines.length), "people.json holds the record");
        assert.ok(await IOUtils.exists(PathUtils.join(Zotero.DataDirectory.dir, "weavero", "people-cache", rec.id + ".jsonlz4")), "the raw records and works in people-cache/");
        assert.strictEqual(await counts(), libCounts, "nothing in any library");
        // The author's menu now shows the record.
        await win.ZoteroPane.selectItem(A.id);
        assert.ok(await wvT.waitFor(() => rowOf("Saubrel"), 15000, 100));
        const cv2 = rowOf("Saubrel"), r2 = cv2.getBoundingClientRect();
        cv2.dispatchEvent(new win.MouseEvent("contextmenu", { bubbles: true, cancelable: true, button: 2,
            screenX: Math.round(win.mozInnerScreenX + r2.left + 20), screenY: Math.round(win.mozInnerScreenY + r2.top + 5) }));
        assert.ok(await wvT.waitFor(() => open(pop()) && item("show") && !item("show").hidden, 5000, 50), "Show in People");
        assert.isTrue(!item("add") || item("add").hidden, "no second Add");
        item("show").doCommand();
        try { pop().hidePopup(); } catch (e) {}
        assert.ok(await wvT.waitFor(() => ZT.selectedID === ppTab().id && q("[data-wv-pp-record='" + rec.id + "']"), 5000, 50), "the tab on him");
    });

    it("Keep, Reject and Edit in the tab write the record; every choice holds through a Refresh; a new conflicting value comes as an alternative marked new", async function () {
        const rec = recOf("Saubrel");
        wv._wvPeopleTabOpen(win, { personID: rec.id, edit: true });
        assert.ok(await wvT.waitFor(() => valRow("phd.institution", "Aix-Marseille University"), 5000, 50));
        valRow("phd.institution", "Aix-Marseille University").querySelector("[data-wv-pp-do='keep']").click();
        assert.ok(await wvT.waitFor(() => linesOf(rec, "phd.institution").find(l => l.source === "orcid").status === "chosen", 5000, 50), "kept");
        assert.equal(linesOf(rec, "phd.institution").find(l => l.source === "thesesfr").status, "alternative");
        assert.ok(await wvT.waitFor(() => valRow("phd.institution", "Aix-Marseille University") && valRow("phd.institution", "Aix-Marseille University").getAttribute("data-status") === "chosen", 5000, 50), "the tab says so");
        // ORCID ends their post there: a place of the history (affdates140), removed there.
        const UCSB = "University of California, Santa Barbara", ucsb = () => linesOf(rec, "place").filter(l => l.value === UCSB).map(l => l.status);
        const placeRow = await wvT.waitFor(() => qa("[data-wv-pp-fact='place'] [data-wv-pp-place]").find(e => e.textContent.includes(UCSB)), 5000, 50);
        assert.ok(placeRow, "in the history");
        placeRow.querySelector("[data-wv-pp-do='reject']").click();
        assert.ok(await wvT.waitFor(() => ucsb().join() === "rejected", 5000, 50), "rejected");
        valRow("phd.year", "2013").querySelector("[data-wv-pp-do='edit']").click();
        const inp = await wvT.waitFor(() => q("[data-wv-pp-editing='phd.year'] input"), 5000, 50);
        assert.ok(inp, "the editor");
        inp.value = "2014";
        inp.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
        assert.ok(await wvT.waitFor(() => linesOf(rec, "phd.year").find(l => l.source === "me" && l.value === "2014" && l.status === "chosen"), 5000, 50), "Edit: the user's value, source me");
        assert.deepEqual(linesOf(rec, "phd.year").filter(l => l.source !== "me").map(l => l.status), ["alternative", "alternative"], "the sources' 2013 kept, as alternatives");
        // A Refresh with the same answers: the choices hold.
        let res = await wv._wvPeopleRefresh(rec.id);
        assert.equal(res.added, 0, "nothing new");
        assert.equal(linesOf(rec, "phd.institution").find(l => l.source === "orcid").status, "chosen", "Keep holds");
        assert.deepEqual(ucsb(), ["rejected"], "Reject holds");
        assert.notInclude(JSON.stringify(lib.wvPpShown(rec, "institution")), UCSB, "and does not come back as their institution");
        assert.equal(lib.wvPpShown(rec, "phd.year")[0].value, "2014", "Edit holds");
        // theses.fr now says something else: a new alternative, marked new; the choice holds.
        const changed = clone(FX.thesesPerson);
        changed.theses["Auteur / Autrice"][0].etablissement_soutenance.nom = "Université d'Aix-Marseille";
        over.theses = changed;
        try { res = await wv._wvPeopleRefresh(rec.id); }
        finally { over.theses = null; }
        assert.equal(res.added, 1, "one new value");
        const nl = linesOf(rec, "phd.institution").find(l => l.value === "Université d'Aix-Marseille");
        assert.deepEqual([nl && nl.source, nl && nl.status, nl && !!nl.isNew], ["thesesfr", "alternative", true]);
        assert.ok(await wvT.waitFor(() => q("[data-wv-pp-fact='phd.institution'] .wv-pp-new"), 5000, 50), "marked new in the tab");
        assert.strictEqual(await counts(), libCounts, "nothing in any library");
    });

    it("homonyms: with no id and no paper, the profiles with the name are listed and the user picks; the library's items by name stand in for the works; a failed service is said plainly", async function () {
        calls.length = 0;
        await wv._wvPeopleAddFromItem(win, B, "Lostrel", "Dorvin");
        const rec = recOf("Lostrel");
        assert.ok(rec, "a record");
        assert.ok(await wvT.waitFor(() => qa("[data-wv-pp-cand]").length === 5, 10000, 50), "five profiles to pick from");
        assert.deepEqual(calls.map(c => c.split("?")[0]), ["https://api.openalex.org/authors"], "only the name search");
        assert.deepEqual(linesOf(rec, "openalex"), [], "nothing taken on the name alone");
        assert.include(q("[data-wv-pp-cand='A9900007102']").textContent, "0000-0000-0007-1053", "each with what tells them apart");
        assert.ok(await wvT.waitFor(() => q("[data-wv-pp-works='offline'] [data-wv-pp-work='item-" + B.id + "']"), 8000, 50), "not looked up yet: the library's items with an author of this name");
        calls.length = 0;
        q("[data-wv-pp-cand='A9900007102']").click();
        assert.ok(await wvT.waitFor(() => notBusy() && linesOf(rec, "openalex").length && q(".wv-pp-status[data-kind='error']"), 10000, 50), "picked; the ORCID lookup failed");
        assert.deepEqual(linesOf(rec, "openalex").map(l => [l.value, l.status]), [["A9900007102", "chosen"]], "the user's pick");
        assert.include(q(".wv-pp-status").textContent, "ORCID");
        // A 503 leaves ORCID alone for a minute, as Wikidata, HAL and IdRef (netset141): the page says until when.
        assert.match(q(".wv-pp-status").textContent, /ORCID is not answering for now\. Try again after /);
        wv._wvHostHold = {};
        assert.strictEqual(await counts(), libCounts, "nothing in any library");
    });

    // The lineage tree (peoplenet, MJT 2026-11-25): a click on a card centres the tree on it
    // (test/people-lineage.spec.js); Follow adds a person not in Researchers, Open opens one.
    it("links and the family tree: the advisors up, the students down (also from another record's side); Follow adds a person with their ids, Open opens a record", async function () {
        const rec = recOf("Saubrel");
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        // The page: the family card (ppside140), its mentors and trainees; the whole tree in its window.
        const sumNames = (dir) => qa("[data-wv-pp-sec='family'] [data-wv-lt-sum='" + dir + "'] .wv-pp-coname").map(e => e.textContent).sort();
        assert.ok(await wvT.waitFor(() => sumNames("up").length === 2, 5000, 50), "the card: " + JSON.stringify(sumNames("up")));
        assert.deepEqual(sumNames("up"), ["Le Barvel, Mikhel", "Le Dizèrn, Stévane"], "the card's two mentors");
        assert.lengthOf(sumNames("down"), 1, "the card's one trainee");
        assert.isNull(q(".wv-pp-lt-view"), "no tree drawn before its tab is shown");
        const tw = () => win._wvLtWin;
        const tqa = (s) => { const w = tw(); return w && !w.closed && w._wvLtReady ? Array.from(w.document.querySelectorAll("[data-wv-pp-sec='tree'] " + s)) : []; };
        const openTree = async (id) => {
            wv._wvLtOpenWindow(win, id);
            const focus = "r:" + id;
            assert.ok(await wvT.waitFor(() => tqa(".wv-pp-lt-view[data-wv-lt-focus='" + focus + "']").length, 10000, 50), "the tree's window on " + id);
        };
        await openTree(rec.id);
        const nodes = (kind) => tqa(".wv-pp-lt-card[data-wv-pp-node='" + kind + "']");
        const nm = (n) => (n.querySelector(".wv-pp-lt-name") || {}).textContent;
        const dump = () => JSON.stringify(tqa(".wv-pp-lt-card").map(n => [n.getAttribute("data-wv-pp-node"), n.getAttribute("data-level"), nm(n)]));
        assert.equal(nodes("self").length, 1, dump());
        // Names "Last, First" in the tree by default (people3, MJT 2026-11-24).
        assert.deepEqual(nodes("advisor").map(nm).sort(), ["Le Barvel, Mikhel", "Le Dizèrn, Stévane"], "two advisors, a level up");
        const labels = tqa(".wv-pp-lt-elabel").map(e => e.textContent);
        assert.isAtLeast(labels.filter(x => /2013/.test(x)).length, 2, "their edges dated: " + labels.join(" | "));
        assert.equal(nodes("student").length, 1, "one student, a level down: " + dump());
        const ys = (n) => Number(n.getAttribute("data-level"));
        assert.isTrue(nodes("advisor").every(n => ys(n) === -1) && ys(nodes("student")[0]) === 1);
        // Le Barvel is not in People: Follow adds him, with his ids, followed.
        const lbCard0 = nodes("advisor").find(n => nm(n).startsWith("Le Barvel"));
        assert.strictEqual(lbCard0.getAttribute("data-people"), "false", "a dashed card");
        lbCard0.querySelector(".wv-pp-lt-follow").click();
        assert.ok(await wvT.waitFor(() => recOf("Le Barvel"), 5000, 50), "added");
        const lb = recOf("Le Barvel");
        assert.deepEqual(["idref", "wikidata", "orcid"].map(k => (lib.wvPpShown(lb, k)[0] || {}).value), ["900071036", "Q999007116", "0000-0000-0007-1133"], "with the ids theses.fr and Wikidata gave");
        assert.isTrue(lb.followed, "followed");
        const lbCard = await wvT.waitFor(() => nodes("advisor").find(n => n.getAttribute("data-wv-pp-person") === lb.id), 5000, 50);
        assert.ok(lbCard, "his card is his record now: " + dump());
        // Open, in the window: his page in the main window.
        lbCard.querySelector(".wv-pp-lt-open").click();
        assert.ok(await wvT.waitFor(() => q("[data-wv-pp-record='" + lb.id + "']"), 5000, 50), "opened");
        // His record: Saubrel as his student, from Saubrel's side -- a chip of his family card, not a row of the Links card
        // (ppage140 cut 4, MJT 2026-12-20 22:34: "I feel that they should be consolidated").
        assert.ok(await wvT.waitFor(() => q("[data-wv-pp-sec='family'] [data-wv-lt-sum='down'] .wv-pp-lt-chip[data-wv-pp-person='" + rec.id + "']"), 5000, 50), "a student from the other record");
        assert.isNull(q("[data-wv-pp-fact='reverse']"), "not in the Links card too");
        await openTree(lb.id);
        const stu = tqa(".wv-pp-lt-card[data-wv-pp-node='student'][data-level='1']");
        assert.equal(stu.length, 1, "Le Barvel's students: " + dump());
        assert.equal(tqa(".wv-pp-lt-card[data-wv-pp-node='student'][data-level='2']").length, 1, "and two levels down, his student's student, through Saubrel's record: " + dump());
        assert.equal(stu[0].getAttribute("data-wv-pp-person"), rec.id, "the card is Saubrel's record");
        stu[0].querySelector(".wv-pp-lt-open").click();
        assert.ok(await wvT.waitFor(() => q("[data-wv-pp-record='" + rec.id + "']"), 5000, 50), "Open opens him");
        await openTree(rec.id);
        assert.equal(tqa(".wv-pp-lt-card[data-wv-pp-node='advisor'][data-people='true']").length, 1, "Le Barvel now a person of People in Saubrel's tree: " + dump());
        // The card on his page says so too: Le Barvel's chip is his record's, with his avatar.
        assert.ok(await wvT.waitFor(() => q("[data-wv-pp-sec='family'] [data-wv-lt-sum='up'] .wv-pp-lt-chip[data-wv-pp-person='" + lb.id + "'] .wv-pp-avatar"), 5000, 50), "the card's chip is his record");
        try { tw().close(); } catch (e) {}
        // A link added by hand: a person of People by that name gets their ids (the add-link
        // row is the edit mode's, MJT 2026-11-26).
        wv._wvPeopleTabOpen(win, { personID: rec.id, edit: true });
        assert.ok(await wvT.waitFor(() => q("[data-wv-pp-linktype]"), 5000, 50), "the add-link row");
        const sel = q("[data-wv-pp-linktype]");
        sel.value = "link.postdoc";
        const name = q("[data-wv-pp-focus='linkname']");
        name.value = "Dorvin Lostrel";
        q("[data-wv-pp-do='link-add']").click();
        assert.ok(await wvT.waitFor(() => linesOf(rec, "link.postdoc").length, 5000, 50), "added");
        const pl = linesOf(rec, "link.postdoc")[0];
        assert.deepEqual([pl.value, pl.source, pl.status, pl.ref && pl.ref.openalex], ["Dorvin Lostrel", "me", "chosen", "A9900007102"], "the user's link, with Lostrel's ids");
        // The researchers of People offered under the field (MJT 2026-11-23: a <datalist> never
        // shows in Zotero's window): every other record, never this one; narrowed as you type,
        // words in any order; the arrow keys and Enter choose one, with that record's ids.
        assert.ok(await wvT.waitFor(() => q("[data-wv-pp-record='" + rec.id + "']") && q("[data-wv-pp-focus='linkname']"), 5000, 50), "redrawn after the add");
        q("[data-wv-pp-linktype]").value = "link.linked";
        const field = q("[data-wv-pp-focus='linkname']");
        const opts = () => qa(".wv-pp-pick:not([hidden]) .wv-pp-pickopt");
        field.value = "";
        field.dispatchEvent(new win.Event("input", { bubbles: true }));
        const others = wv._wvPeopleAllSync().filter(p => p.id !== rec.id).length;
        assert.equal(opts().length, others, "an empty field: every other researcher");
        assert.isFalse(opts().some(o => o.getAttribute("data-wv-pp-person") === rec.id), "never the open record");
        field.value = "lostrel d";
        field.dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.isAbove(opts().length, 0, "words in any order");
        assert.isTrue(opts().every(o => o.textContent.includes("Lostrel")), opts().map(o => o.textContent).join(" | "));
        field.dispatchEvent(new win.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
        assert.equal(opts()[0].getAttribute("aria-selected"), "true", "the arrow moves onto the first");
        field.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
        assert.ok(await wvT.waitFor(() => linesOf(rec, "link.linked").length, 5000, 50), "chosen");
        const ll = linesOf(rec, "link.linked")[0];
        assert.deepEqual([ll.value, ll.ref && ll.ref.openalex], ["Dorvin Lostrel", "A9900007102"], "the chosen record's name and ids");
        assert.strictEqual(await counts(), libCounts, "nothing in any library");
    });

    /** A page opened is drawn two or three times: the same page and the same search field for 500 ms, the library index settled. */
    const pageAtRest = async () => {
        let was = null, at = 0;
        assert.ok(await wvT.waitFor(() => {
            const f = q("[data-wv-pp-wsearch]");
            // The library index, when it ends, draws the page again.
            if (wv._wvPpLibT || wv._wvPpLibBuilding || wv._wvPpLibStale) { was = null; return null; }
            if (!f || f !== was) { was = f; at = Date.now(); return null; }
            return Date.now() - at > 500 ? true : null;
        }, 20000, 50), "the page at rest");
    };

    /** The lower pane on its Publications tab. */
    const pubsTab = () => { const b = q(".wv-pp-bpane .wv-pp-ptab[data-wv-pp-ptabof='works']"); if (b.getAttribute("aria-selected") !== "true") b.click(); };

    /** The row of a work; one out of the list's view is scrolled to first (a virtual list draws only the rows in view). */
    const workRow = (id) => {
        const find = () => q("[data-wv-pp-works='openalex'] [data-wv-pp-work='" + id + "']");
        const r = find(), b = q("[data-wv-pp-works='openalex'] .virtualized-table-body"), one = b && b.querySelector(".row");
        if (r || !one) return r;
        const i = wv._wvPeopleWtProbe(win).ids.indexOf(id);
        if (i < 0) return null;
        b.scrollTop = Math.max(0, (i - 1) * one.getBoundingClientRect().height);
        b.dispatchEvent(new win.Event("scroll"));
        return find();
    };

    it("publications: the person's works, marked in the library or not (Weavero's matcher), each with its type's icon and its citation; a click selects it and the item pane shows it (DEC-46), a double-click or Enter opens the library's item, a paper you lack its page", async function () {
        const rec = recOf("Saubrel");
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        // The cases above leave the edit mode on; it has no publications (editpubs140).
        await wv._wvPeoplePageEdit(win, false, "cancel");
        // The case above leaves the lower pane on the tree.
        pubsTab();
        // The publications at the page's whole height: a virtual list draws only the rows in view.
        wv._wvPeoplePsplitSet(win, "max");
        await pageAtRest();
        const w = workRow;
        assert.ok(await wvT.waitFor(() => w("W7900000102") && w("W7900000101"), 20000, 100), "the works, from the cache");
        assert.equal(w("W7900000102").getAttribute("data-in"), "true", "this paper: in the library (by its DOI)");
        assert.equal(w("W7900000101").getAttribute("data-in"), "false", "another: not");
        assert.equal(q("[data-wv-pp-inlib]").getAttribute("data-wv-pp-inlib"), "1");
        // MJT 2026-11-25: "the publications need to have the item type icon when possible";
        // "the full metadata information usually displayed as citation, such as volume and
        // issue numbers"; "Hovering on the links ... must show the link in the tooltip".
        const out = w("W7900000101");
        assert.equal(out.querySelector(".icon-item-type").getAttribute("data-item-type"), "journalArticle", "OpenAlex's article: Zotero's journal article icon");
        assert.equal(out.querySelector("[data-wv-pp-cite]").getAttribute("data-wv-pp-cite"), "Journal of Computational Physics 530 (2), 115533", "journal volume (issue), pages");
        assert.equal(out.querySelector(".wv-pp-wtitle").getAttribute("data-wv-url"), "https://doi.org/10.1016/j.jcp.2026.9915533", "the link a double-click follows");
        assert.isNull(out.querySelector(".wv-pp-wtitle").getAttribute("title"), "no tooltip on a row (DEC-46): the item pane shows the work");
        assert.equal(w("W7900000103").getAttribute("data-wv-pp-wtype"), "preprint", "arXiv: a preprint");
        const inl = w("W7900000102");
        assert.equal(inl.querySelector(".icon-item-type").getAttribute("data-item-type"), A.getItemTypeIconName(), "in the library: the item's own icon");
        // In the library: the item's link on the title; its tooltip is the row's card, not the zotero://
        // address (MJT 2026-12-02, "Use the Weavero tooltip"; until then the address was the title's tooltip).
        assert.equal(inl.querySelector(".wv-pp-wtitle").getAttribute("data-wv-url"), "zotero://select/library/items/" + A.key, "in the library: the item's link");
        assert.isNull(inl.querySelector(".wv-pp-wtitle").getAttribute("title"), "no address tooltip over the card");
        // MJT 2026-11-25: "Why not use the same circles convention as in the references?" -- the
        // References' marks: blue dot in your library without a PDF (A has none), grey ring not in it.
        assert.equal(inl.querySelector(".wv-pp-wmark").getAttribute("data-wv-refs-kind"), "nopdf", "in the library, no PDF: the blue dot");
        assert.equal(out.querySelector(".wv-pp-wmark").getAttribute("data-wv-refs-kind"), "web", "not in the library: the grey ring");
        assert.ok(out.querySelector(".wv-pp-wmark svg circle"), "drawn as the References draw it");
        // "Also reuse the same item cards as in the references": since DEC-46 (MJT 2026-12-11, the item pane at the
        // bottom right; gesture: the master's choice for the test build, Zotero's items list) the References' card
        // is in the item pane beside the list, for the row a click selects -- no hover card on a row any more.
        // The library index a change of the runner's items schedules (people.ts _wvPeopleLibWire,
        // LIB_REBUILD_MS) draws the tab again when it ends: settled first, or the row hovered is
        // replaced under the pointer and its card never comes (traced on Zotero 10 after
        // people-table.spec.js, 1.3.0-peoplenet.16: _wvPeopleLibIndexBuild -> _wvPeopleRenderAll).
        assert.ok(await wvT.waitFor(() => (!wv._wvPpLibT && !wv._wvPpLibBuilding && !wv._wvPpLibStale ? true : null), 15000, 50), "the library index settled");
        await sleep(50);
        const hov = w("W7900000102");
        hov.dispatchEvent(new win.MouseEvent("mouseenter"));
        hov.dispatchEvent(new win.MouseEvent("mousemove", { bubbles: true }));   // A pointer that enters also moves (the card arms on the first move: lib/hover.ts).
        await sleep(700);   // fixed-wait: longer than the hover card's rest delay (lib/hover.ts), to prove none comes.
        assert.isNull(doc.querySelector(".wv-pp-whcard"), "no hover card on a row");
        hov.dispatchEvent(new win.MouseEvent("mouseleave"));
        const ip = () => q("[data-wv-pp-sec='works'] .wv-pp-ip");
        assert.equal(ip().getAttribute("data-wv-pp-ip"), "none", "the item pane, empty before a selection");
        // psplit140: the empty pane says what is in view, as Zotero's "N items in this view" (people-psplit.spec.js).
        assert.match(ip().textContent, /^\d+ publications? in this view$/);
        // ppcols140 part 7: Zotero's VirtualizedTable (people-wtable.ts); its rows are the grid's rows.
        const list = q("[data-wv-pp-works='openalex'] .wv-pp-wlist");
        const vt = list.querySelector(".virtualized-table");
        assert.ok(vt, "Zotero's table");
        assert.equal(hov.getAttribute("role"), "row");
        // A click selects (Zotero's items list: on the release, as VirtualizedTable), the item pane shows the work.
        const pick = async (el) => {
            el.dispatchEvent(new win.MouseEvent("mousedown", { bubbles: true, button: 0, view: win }));
            el.dispatchEvent(new win.MouseEvent("mouseup", { bubbles: true, button: 0, view: win }));
            await sleep(60);   // fixed-wait: React.
        };
        await pick(hov);
        assert.equal(w("W7900000102").getAttribute("aria-selected"), "true", "a click selects the row");
        assert.deepEqual(wv._wvPeopleViewOf(win).wsel, { rec: rec.id, id: "W7900000102" }, "the view remembers it");
        assert.equal(ip().getAttribute("data-wv-pp-ip"), "lib", "in the library");
        assert.equal(ip().querySelector(".wv-pp-ip-title").textContent, A.getField("title"), "the item's own title at its head");
        assert.isNull(ip().querySelector(".wv-pp-wmark, [data-wv-refs-kind]"), "no in-library mark in the pane (its item-type icon only)");
        assert.equal(w("W7900000102").querySelector(".wv-pp-wmark").getAttribute("data-wv-refs-kind"), "nopdf", "the row keeps its dot");
        assert.ok(ip().querySelector("[data-wv-pp-ip-link='doi']"), "its DOI link");
        assert.ok(ip().querySelector("[data-wv-pp-ip-link='openalex']"), "its OpenAlex link");
        assert.equal(ip().querySelector("[data-wv-pp-ip='matched']").getAttribute("data-how"), "doi", "matched by its DOI");
        const acts = Array.from(ip().querySelectorAll(".wv-pp-ip-acts > [data-wv-pp-ip-act]")).map(a => a.getAttribute("data-wv-pp-ip-act"));
        // A has no PDF: its web page, and its library, whose menu has Copy As (paperinfo141). The full check:
        // people-ipane-form.spec.js.
        assert.deepEqual(acts, ["online", "library"], "the pane's two buttons");
        const libImg = ip().querySelector("[data-wv-pp-ip-act='library'] img");
        assert.match(libImg.getAttribute("src"), /collection-tree\/16\/(light|dark)\/library\.svg$/, "the library button wears its library's icon (rtab1s2: an empty button)");
        // A paper you lack: the same pane from OpenAlex's data, Open in Browser. The row read now: `out` was taken
        // before the library index settled, and a draw since replaces every row (rtab1t, Z11: the press went to a
        // detached row and the first stayed selected).
        await pick(w("W7900000101"));
        assert.notEqual(w("W7900000102").getAttribute("aria-selected"), "true", "one row selected");
        assert.equal(w("W7900000101").getAttribute("aria-selected"), "true");
        assert.equal(ip().getAttribute("data-wv-pp-ip"), "web", "not in the library");
        assert.ok(ip().querySelector("[data-wv-pp-ip='notinlib']"), "says it");
        // No in-library mark in the pane, the line above says the state; the list row keeps its grey ring (MJT
        // 2026-12-20 17:07: "Remove from the right pane").
        assert.isNull(ip().querySelector(".wv-pp-wmark, [data-wv-refs-kind]"), "no in-library mark in the pane");
        assert.equal(w("W7900000101").querySelector(".wv-pp-wmark").getAttribute("data-wv-refs-kind"), "web", "the row keeps its ring");
        assert.ok(w("W7900000101").querySelector(".wv-pp-wmark svg circle"), "drawn");
        launched = [];
        ip().querySelector("[data-wv-pp-ip-act='web']").click();
        assert.deepEqual(launched, ["https://doi.org/10.1016/j.jcp.2026.9915533"], "Open in Browser: its DOI page");
        launched = [];
        w("W7900000101").dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, button: 0, detail: 2, view: win }));
        await sleep(40);   // fixed-wait: React.
        assert.deepEqual(launched, ["https://doi.org/10.1016/j.jcp.2026.9915533"], "a double-click: its DOI page");
        // The keys of Zotero's items list (VirtualizedTable's own): Home / End / Up / Down select, Escape clears (ours).
        const sel = () => wv._wvPeopleWtProbe(win).sel;
        const nRows = wv._wvPeopleWtProbe(win).ids.length;
        const key = async (k) => { vt.focus(); vt.dispatchEvent(new win.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true })); await sleep(60); };   // fixed-wait: one animation frame and React.
        await key("Home");
        assert.equal(sel(), 0, "Home: the first row");
        await key("ArrowDown");
        assert.equal(sel(), 1, "Down: the next one");
        await key("End");
        assert.equal(sel(), nRows - 1, "End: the last one");
        await key("Escape");
        assert.equal(sel(), -1, "Escape clears");
        assert.isNull(list.querySelector(".wv-pp-work[aria-selected='true']"), "no row selected");
        assert.equal(ip().getAttribute("data-wv-pp-ip"), "none", "and the item pane");
        // The selection stays across the list's redraws (a filter that keeps the row, then none).
        await key("Home");
        await pick(w("W7900000102"));
        const field = q("[data-wv-pp-wsearch]");
        field.value = "fibre drops";
        field.dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.equal(w("W7900000102").getAttribute("aria-selected"), "true", "still selected after a filter");
        assert.equal(ip().querySelector(".wv-pp-ip-title").textContent, A.getField("title"), "the pane still shows it");
        field.value = "";
        field.dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.equal(w("W7900000102").getAttribute("aria-selected"), "true", "and after the filter is cleared");
        // Enter and a double-click open the selected row as Zotero's items list does (ppcols140 part 9a, MJT 2026-12-20
        // 15:36: "A double click ... should open the attachment file when possible, to match the behaviour in Zotero's
        // item tree"): ZoteroPane.viewItems of the row's window, with the event. A middle-click keeps Weavero's open
        // rules (open-where.ts: a middle-click opens it in the background).
        const zp = win.ZoteroPane, ownView = Object.prototype.hasOwnProperty.call(zp, "viewItems"), origView = zp.viewItems;
        const viewed = [], targets = [];
        zp.viewItems = async (items, ev) => { viewed.push([items.map(i => i.id).join(), ev && ev.type]); };
        const ownTarget = Object.prototype.hasOwnProperty.call(wv, "_wvOpenTarget"), origTarget = wv._wvOpenTarget;
        wv._wvOpenTarget = async (_w, what, where) => { targets.push([String(what && what.item && what.item.id), where]); return true; };
        try {
            await key("Enter");
            assert.deepEqual(viewed, [[String(A.id), "keydown"]], "Enter: Zotero's viewItems of the library's item");
            w("W7900000102").dispatchEvent(new win.MouseEvent("dblclick", { bubbles: true, button: 0, detail: 2, view: win }));
            await sleep(40);   // fixed-wait: React.
            assert.deepEqual(viewed[1], [String(A.id), "dblclick"], "a double-click: the same");
            w("W7900000102").dispatchEvent(new win.MouseEvent("auxclick", { bubbles: true, button: 1, view: win }));
            assert.ok(await wvT.waitFor(() => (targets.length ? true : null), 3000, 20), "a middle-click: Weavero's open rules");
            assert.deepEqual(targets, [[String(A.id), "background"]], "a middle-click: the library's item, in the background");
            assert.lengthOf(viewed, 2, "not viewItems");
        }
        finally {
            if (ownView) zp.viewItems = origView; else delete zp.viewItems;
            if (ownTarget) wv._wvOpenTarget = origTarget; else delete wv._wvOpenTarget;
        }
    });

    it("publications: find, sort, and Weavero's funnel -- In your library, Type, Journal, Decade, a click includes, Alt+click excludes -- the list redrawn in place, the search field keeping the focus", async function () {
        // MJT 2026-11-25: "For the publications part, add some sorting and filtering options";
        // "The filters should follow the Weavero filters design, with the Alt+Click option to exclude".
        const rec = recOf("Saubrel");
        wv._wvPeopleTabOpen(win, { personID: rec.id });
        pubsTab();
        const w = (id) => q("[data-wv-pp-works='openalex'] [data-wv-pp-work='" + id + "']");
        assert.ok(await wvT.waitFor(() => w("W7900000102") && q("[data-wv-pp-wsearch]"), 20000, 100));
        await pageAtRest();
        // The table's rows (ppcols140 part 7: a virtual list draws the rows in view only, so its own state is read).
        const shown = () => wv._wvPeopleWtProbe(win).ids;
        assert.equal(Number(q(".wv-pp-wlist").getAttribute("data-wv-pp-wshown")), 20, "every work of the fixture");
        {
            // 20 rows in the page's bottom part, whose height is the split's: the table scrolls on its own, three rows or more in view.
            const b = q(".wv-pp-wlist .virtualized-table-body"), row = q(".wv-pp-wlist .row").getBoundingClientRect().height;
            assert.isAtLeast(b.clientHeight, 3 * row - 1, "rows in view (" + b.clientHeight + " for rows of " + row + ")");
        }
        // The search: words in the title, the authors, the journal or the DOI, in any order.
        const field = q("[data-wv-pp-wsearch]"), find = q(".wv-pp-ptool[data-wv-pp-toolsof='works'] [data-wv-pp-tfind]");
        // Folded to its magnifier where four tabs leave it no room: opened by it, as a reader does.
        if (find && find.getClientRects().length) find.click(); else field.focus();
        field.value = "fibre drops";
        field.dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.deepEqual(shown(), ["W7900000102"], "found by its title's words");
        assert.strictEqual(doc.activeElement, field, "the field keeps the focus: the list alone is redrawn");
        field.value = "computational";
        field.dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.deepEqual(shown(), ["W7900000101"], "found by its journal");
        field.value = "";
        field.dispatchEvent(new win.Event("input", { bubbles: true }));
        assert.equal(shown().length, 20);
        // Sort: the table's column titles since ppcols140 part 7 (no Sort chip; a title's click: people-wtable.spec.js).
        assert.isNull(q("[data-wv-pp-wsort]"), "no Sort chip");
        const sortBy = async (dir) => { wv._wvPeopleWtSortSet(win, "year", dir); await sleep(100); };   // fixed-wait: React.
        const years = () => Array.from(root().querySelectorAll("[data-wv-pp-works='openalex'] .wv-pp-wyear")).map(y => Number(y.textContent));
        await sortBy(1);
        assert.deepEqual(years(), years().slice().sort((a, b) => a - b), "oldest first");
        assert.isBelow(years()[0], 2026);
        await sortBy(-1);
        assert.deepEqual(years(), years().slice().sort((a, b) => b - a), "newest first");
        try { Zotero.Prefs.clear("weavero.people.workColumns"); } catch (e) {}
        // The funnel: Weavero's filter popup, its tri-state tiles.
        const funnel = q("[data-wv-pp-wfunnel]");
        assert.ok(funnel, "the funnel");
        // The table's funnel drawing (review 2026-12-02: one Weavero funnel in the tab): Zotero's filter.svg, the
        // per-theme stem, Zotero's dropmarker; no baked data: icon, no caret of its own.
        assert.strictEqual(funnel.querySelector(".wv-pp-funnel-icon").getAttribute("src"), "chrome://zotero/skin/16/universal/filter.svg");
        assert.isOk(funnel.querySelector(".wv-filter-stem"), "the amber stem");
        assert.isOk(funnel.querySelector(".toolbarbutton-menu-dropmarker"), "Zotero's arrow");
        assert.isNull(funnel.querySelector("img, .wv-pp-caret"), "no image of its own, no caret of its own");
        funnel.click();
        const pop = await wvT.waitFor(() => doc.getElementById("wv-pp-wfilter-popup"), 5000, 50);
        assert.ok(pop, "the funnel's popup");
        assert.equal(pop.querySelector(".wv-filter-top-hint").textContent, "Alt+click to exclude");
        // The tiles' tooltips carry their facts only; the hint above says the gestures once (psplit140 cut 6).
        for (const b of Array.from(pop.querySelectorAll("[data-wv-pp-wfkey]"))) assert.notMatch(String(b.getAttribute("title")), /click/i, "a tile's facts only: " + b.getAttribute("title"));
        const tile = (key, value) => pop.querySelector("[data-wv-pp-wfkey='" + key + "'][data-wv-pp-wfval='" + value + "']");
        const click = (key, value, alt) => tile(key, value).dispatchEvent(new win.MouseEvent("click", { bubbles: true, altKey: !!alt }));
        // The References' marks as tiles: blue dot (in your library, no PDF) and grey ring; no green dot
        // tile, no paper has a PDF here.
        assert.isNull(tile("kind", "pdf"), "a kind no paper has: no tile");
        // One icon each, as the items filter's (funicon140): the name and the count for a screen reader and in the tooltip.
        const says = (b) => { assert.equal(b.getAttribute("title"), b.getAttribute("aria-label")); return b.getAttribute("aria-label").replace(/[\u2068\u2069]/g, ""); };
        assert.equal(says(tile("kind", "nopdf")), "In your libraries, without a PDF (1)", "in your library: its count");
        assert.equal(says(tile("kind", "web")), "Not found in your libraries (19)");
        assert.equal(tile("kind", "nopdf").querySelector(".wv-pp-fmark").getAttribute("data-wv-refs-kind"), "nopdf", "the tile's mark");
        click("kind", "nopdf");
        assert.deepEqual(shown(), ["W7900000102"], "In your library");
        assert.equal(tile("kind", "nopdf").dataset.selected, "true", "the tile included");
        assert.isTrue(funnel.classList.contains("wv-pp-funnel-active"), "the funnel's dot");
        {
            const dot = win.getComputedStyle(funnel, "::after");
            assert.deepEqual([dot.insetInlineStart, dot.top], ["14px", "1px"], "the dot at the icon's corner, on the inline start (RTL too)");
        }
        click("kind", "nopdf", true);
        assert.equal(shown().length, 19, "Alt+click: the papers you lack");
        assert.equal(tile("kind", "nopdf").dataset.excluded, "true", "the tile excluded");
        click("kind", "nopdf", true);
        assert.equal(shown().length, 20, "Alt+click again: cleared");
        click("kind", "nopdf", true);
        click("kind", "nopdf");
        assert.equal(shown().length, 20, "a plain click on the excluded tile: cleared too");
        assert.isFalse(funnel.classList.contains("wv-pp-funnel-active"), "no dot");
        assert.equal(tile("type", "preprint").querySelector(".icon-item-type").getAttribute("data-item-type"), "preprint", "a type's tile: Zotero's icon");
        click("type", "preprint");
        assert.deepEqual(shown(), ["W7900000103"], "the preprints alone");
        click("type", "preprint");
        click("type", "preprint", true);
        assert.equal(shown().length, 19, "Alt+click: every work but the preprints");
        assert.notInclude(shown(), "W7900000103");
        click("type", "preprint", true);
        click("venue", "Soft Matter");
        assert.deepEqual(shown(), ["W7900000102"], "one journal");
        click("type", "preprint");
        assert.deepEqual(shown(), [], "every section must hold (AND): a Soft Matter preprint, none");
        assert.isNull(pop.querySelector("[data-wv-pp-fsec='decade']"), "one decade only (2020s): no Decade section");
        pop.querySelector("[data-wv-pp-wfclear]").click();
        assert.equal(shown().length, 20, "Clear");
        // Escape closes it, the funnel gets the focus back.
        pop.dispatchEvent(new win.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        assert.ok(await wvT.waitFor(() => !doc.getElementById("wv-pp-wfilter-popup"), 3000, 50), "closed");
        wv._wvPeoplePsplitSet(win, "");
    });

    it("Build from followed authors: a record per author (To check, followed), the ones there already only marked followed; the lookups one at a time with progress, and Stop", async function () {
        wv._wvPeopleTabOpen(win, {});
        const doc0 = { format: "alerts/1", followed_authors: [
            { name: "Aldwin Saubrel", openalex: ["A9900007111"], confidence: "high", enabled: true },
            { name: "Dorvin Lostrel", openalex: ["A9900007102"], confidence: "high", enabled: true },
            { name: "Ann Buildone", openalex: ["A5000000001"], confidence: "medium", enabled: true },
            { name: "Ben Buildtwo", openalex: ["A5000000002"], confidence: "low", enabled: true },
            { name: "Cy Buildthree", openalex: ["A5000000003"], confidence: "low", enabled: true },
            { name: "Dee Nameonly", openalex: [], enabled: true },
        ] };
        over.slow = 150;
        calls.length = 0;
        let r;
        try {
            r = await wv._wvPeopleBuild(doc0);
            assert.deepEqual([r.added, r.followed, r.queued], [4, 2, 3], "four new, two already there now followed, three with an id to look up");
            assert.ok(await wvT.waitFor(() => q("[data-wv-pp-build='running']"), 3000, 20), "the progress line");
            assert.ok(q("[data-wv-pp-act='build-stop']"), "Stop");
            q("[data-wv-pp-act='build-stop']").click();
            assert.ok(await wvT.waitFor(() => wv._wvPpBuild && !wv._wvPpBuild.running, 15000, 50), "stopped");
            assert.isBelow(wv._wvPpBuild.done, 3, "before every lookup was done");
        }
        finally { over.slow = 0; }
        const one = recOf("Buildone");
        assert.ok(one && one.check && one.followed, "a new record: To check, followed");
        assert.deepEqual(linesOf(one, "openalex").map(l => [l.value, l.source]), [["A5000000001", "radar"]], "the alerts file's id, its source named (the stored key stays \"radar\")");
        assert.equal(linesOf(recOf("Nameonly"), "openalex").length, 0, "a name alone: no id, nothing fetched for it");
        assert.isFalse(calls.some(c => /Nameonly/.test(c)), "never searched by its name");
        assert.isTrue(recOf("Saubrel").followed && recOf("Lostrel").followed, "the ones there already: followed");
        assert.equal(wv._wvPeopleAllSync().filter(p => p.last === "Saubrel").length, 1, "never twice");
        // A second Build adds nothing.
        const r2 = await wv._wvPeopleBuild(doc0);
        assert.deepEqual([r2.added, r2.followed], [0, 0]);
        if (wv._wvPpBuild) wv._wvPpBuild.stop = true;
        assert.strictEqual(await counts(), libCounts, "nothing in any library");
        // The left pane's views count them (the Google Contacts design, step 2).
        wv._wvPeopleTabRender(win);
        const n = (k) => Number(q("[data-wv-pp-nav='" + k + "'] .wv-pp-navn").textContent);
        assert.equal(n("all"), wv._wvPeopleAllSync().length);
        assert.equal(n("followed"), wv._wvPeopleAllSync().filter(p => p.followed).length);
        q("[data-wv-pp-nav='followed']").click();
        assert.ok(await wvT.waitFor(() => wv._wvPeopleTableIds(win).length === n("followed"), 5000, 50), "the view Followed lists them: " + wv._wvPeopleTableIds(win).length);
        wv._wvPeopleSetShow(win, "all");
        // The source chip of a value from the alerts file: the interface's words
        // (weavero-people-source-radar), as for "you" and "your items".
        wv._wvPeopleTabOpen(win, { personID: one.id, edit: true });
        const chipOf = () => { const r = valRow("openalex", "A5000000001"); return r ? r.querySelector(".wv-pp-src[data-source='radar']") : null; };
        assert.ok(await wvT.waitFor(() => chipOf(), 5000, 50), "the id's row, with its source chip");
        assert.equal(chipOf().textContent.trim(), "alerts file", "the chip names the alerts file");
    });

    it("Build from a File: a file that is no alerts file is said, it is not as if the picker was cancelled", async function () {
        const path = PathUtils.join(PathUtils.tempDir, "wv-test-alerts-" + Date.now() + ".json");
        await IOUtils.writeUTF8(path, "{ not JSON");
        const own = Object.prototype.hasOwnProperty.call(wv, "_wvPeopleBuildFromFile"), pick = wv._wvPeopleBuildFromFile, msg = wv._wvPpBuildMsg;
        const n = wv._wvPeopleAllSync().length;
        try {
            wv._wvPeopleBuildFromFile = () => wv._wvPeopleBuildFrom(path);
            await wv._wvPeopleBuildFromTab(win, true);
            assert.include(String(wv._wvPpBuildMsg), path, "said, with the file");
            wv._wvPeopleBuildFromFile = async () => null;
            await wv._wvPeopleBuildFromTab(win, true);
            assert.strictEqual(wv._wvPpBuildMsg, "", "cancelled: nothing to say");
            assert.strictEqual(wv._wvPeopleAllSync().length, n, "nobody added");
        }
        finally {
            if (own) wv._wvPeopleBuildFromFile = pick; else delete wv._wvPeopleBuildFromFile;
            wv._wvPpBuildMsg = msg;
            await IOUtils.remove(path, { ignoreAbsent: true });
        }
    });
});
