INSERT INTO categories (slug,name_en,name_ar) VALUES
 ('politics','Politics','سياسة'),('health','Health','صحة'),('science','Science & Technology','علوم وتكنولوجيا'),
 ('economy','Economy','اقتصاد'),('society','Society','مجتمع'),('conflict','Conflict & Security','نزاعات وأمن'),
 ('environment','Environment','بيئة'),('media','Media & Social Media','إعلام ومواقع التواصل'),('other','Other','أخرى')
ON CONFLICT (slug) DO NOTHING;
-- Starter source ratings. These are the project's editable starting point, NOT an authoritative ranking.
INSERT INTO sources (domain,name,kind,credibility,note) VALUES
 ('reuters.com','Reuters','news-agency','high','Wire service with published corrections policy'),
 ('apnews.com','Associated Press','news-agency','high','Wire service with published corrections policy'),
 ('afp.com','Agence France-Presse','news-agency','high','Wire service'),
 ('factcheck.afp.com','AFP Fact Check','fact-checker','high','Fact-checking unit'),
 ('bbc.com','BBC','broadcaster','high','Public broadcaster'),
 ('bbc.co.uk','BBC','broadcaster','high','Public broadcaster'),
 ('snopes.com','Snopes','fact-checker','high','Fact-checking organisation'),
 ('factcheck.org','FactCheck.org','fact-checker','high','Fact-checking project'),
 ('politifact.com','PolitiFact','fact-checker','high','Fact-checking organisation'),
 ('fatabyyano.net','Fatabyyano','fact-checker','high','Arabic fact-checking platform'),
 ('misbar.com','Misbar','fact-checker','high','Arabic fact-checking platform'),
 ('who.int','World Health Organization','intergovernmental','high','Primary source for health guidance'),
 ('un.org','United Nations','intergovernmental','high','Primary institutional source'),
 ('worldbank.org','World Bank','intergovernmental','high','Primary source for development data'),
 ('nature.com','Nature','journal','high','Peer-reviewed journals'),
 ('wikipedia.org','Wikipedia','encyclopedia','medium','Community-edited. Use to find primary sources, not as final proof'),
 ('wikidata.org','Wikidata','database','medium','Community-edited structured data'),
 ('aljazeera.com','Al Jazeera','broadcaster','medium','Broadcaster with editorial stance. Compare with independent sources'),
 ('theguardian.com','The Guardian','news','medium','Newspaper with editorial stance'),
 ('nytimes.com','The New York Times','news','medium','Newspaper with editorial stance')
ON CONFLICT (domain) DO NOTHING;
