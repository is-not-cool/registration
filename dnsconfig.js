var regNone = NewRegistrar("none");
var providerCf = DnsProvider(NewDnsProvider("cloudflare"));

var rootDomain = "is-not.cool";
var proxy = {
  on: { "cloudflare_proxy": "on" },
  off: { "cloudflare_proxy": "off" }
};

function getDomainsList(filesPath) {
  var result = [];
  var files = glob.apply(null, [filesPath, true, ".json"]);

  for (var i = 0; i < files.length; i++) {
    var name = files[i].split("/").pop().replace(/\.json$/, "");
    result.push({ name: name, data: require(files[i]) });
  }

  return result;
}

var domains = getDomainsList("./domains");
var commit = [];

for (var idx in domains) {
  var subdomainName = domains[idx].name;
  var domainData = domains[idx].data;
  var proxyState = proxy.off; // disabled by default

  if (!domainData || !domainData.records) {
    continue;
  }

  if (domainData.proxied === true) {
    proxyState = proxy.on;
  }

  if (domainData.records.A) {
    for (var a in domainData.records.A) {
      commit.push(
        A(subdomainName, IP(domainData.records.A[a]), proxyState)
      );
    }
  }

  if (domainData.records.AAAA) {
    for (var aaaa in domainData.records.AAAA) {
      commit.push(
        AAAA(subdomainName, domainData.records.AAAA[aaaa], proxyState)
      );
    }
  }

  if (domainData.records.CNAME) {
    commit.push(
      CNAME(subdomainName, domainData.records.CNAME + ".", proxyState)
    );
  }

  if (domainData.records.MX) {
    for (var mx in domainData.records.MX) {
      commit.push(
        MX(subdomainName, 10, domainData.records.MX[mx] + ".")
      );
    }
  }

  if (domainData.records.NS) {
    for (var ns in domainData.records.NS) {
      commit.push(
        NS(subdomainName, domainData.records.NS[ns] + ".")
      );
    }
  }

  if (domainData.records.TXT) {
    for (var txt in domainData.records.TXT) {
      commit.push(
        TXT(subdomainName, domainData.records.TXT[txt])
      );
    }
  }

  if (domainData.records.SRV) {
    for (var srv in domainData.records.SRV) {
      var srvRecords = domainData.records.SRV[srv];
      commit.push(
        SRV(subdomainName, srvRecords.priority, srvRecords.weight, srvRecords.port, srvRecords.target + ".")
      );
    }
  }

  if (domainData.records.DS) {
    for (var ds in domainData.records.DS) {
      var dsRecords = domainData.records.DS[ds];
      commit.push(
        DS(subdomainName, dsRecords.key_tag, dsRecords.algorithm, dsRecords.digest_type, dsRecords.digest)
      );
    }
  }
}

var ignored = [
  IGNORE("x", "AAAA")
];

D(rootDomain, regNone, providerCf, commit, ignored, { no_ns: "true" });
