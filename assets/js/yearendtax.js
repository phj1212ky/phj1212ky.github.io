/*
 * 2026년 귀속 연말정산 예상 환급액 계산기 (yearendtax.js)
 *
 * 모든 계산은 브라우저 안에서만 처리하며 입력값을 어디에도 전송·저장하지 않습니다.
 *  - 2026년 귀속(2027년 초 회사 연말정산) 기준, 국세청 2026-12-16 안내·소득세법·조세특례제한법 반영
 *      · 근로소득공제: 총급여 구간별 70%~2% (한도 2,000만 원, 소득세법 제47조)
 *      · 인적공제(기본공제): 1명당 150만 원 (본인 포함)
 *      · 연금보험료공제·특별소득공제: 근로자 부담 국민연금 4.75%, 건강보험 3.595%,
 *        장기요양(건강보험료의 13.14%), 고용보험 0.9%를 총급여에서 추정
 *      · 신용카드 등 소득공제: 총급여 25% 초과 사용분, 신용카드 15%·체크카드/현금영수증 30%,
 *        기본한도 2026년 귀속 자녀 수 가산(총급여 7천만 원 이하 300만 원 + 자녀 1명 50만·2명 이상 100만,
 *        7천만 원 초과 250만 원 + 자녀 1명 25만·2명 이상 50만)
 *      · 연금계좌 세액공제: 총급여 5,500만 원 이하 15%, 초과 12% (연금저축 600만 원, IRP 합산 900만 원 한도)
 *      · 월세 세액공제: 총급여 8,000만 원 이하, 연간 월세 1,000만 원 한도, 총급여 5,500만 원 이하 17%·초과 15%
 *      · 자녀세액공제: 2026년 귀속 9세 이상 자녀 1명 25만·2명 55만·3명 이상 55만 + 2명 초과 1명당 40만 원
 *      · 근로소득세액공제: 산출세액 130만 원 이하 55%·초과 71.5만 원 + 30%, 총급여별 한도 74만~20만 원
 *      · 지방소득세: 결정세액(소득세)의 10%
 *      · 중소기업 취업자 감면(조특법 제30조, 시행령 제27조): 산출세액 × 감면 대상 급여 비율 × 90%·70%, 연 200만 원 한도.
 *        감면을 받으면 근로소득세액공제에 (1 − 감면세액 ÷ 산출세액)을 곱함 (국세청 감면제도 안내 책자의 계산 사례와 대조)
 *      · 특별세액공제: 보장성보험료 12%(100만 원 한도), 의료비 15%(총급여 3% 초과분), 교육비 15%, 일반기부금 15%·30%
 *      · 표준세액공제 13만 원: 특별소득공제·특별세액공제·월세 세액공제를 모두 쓰지 않는 경우와 비교해 세금이 적은 쪽 적용
 *      · 혼인세액공제 50만 원 (2026년 혼인신고, 생애 1회)
 *  - 전통시장·대중교통·도서공연 추가공제, 주택자금공제, 난임·미숙아 의료비 우대율, 장애인전용보험,
 *    고향사랑·정치자금 기부금, 종교단체 기부금 한도, 소득공제 종합한도는 계산하지 않습니다(안내 문구로 명시).
 *  - 참고용 추정치이며 실제 환급·추징액은 회사 원천징수 내역과 공제 증빙에 따라 달라집니다.
 */
(function (global) {
  'use strict';

  var RATES = {
    basicDeductionPerPerson: 1500000,
    pensionEmployee: 0.0475,
    pensionBaseMonthlyCap: 6590000,
    healthEmployee: 0.03595,
    longTermCareOfHealth: 0.1314,
    employmentEmployee: 0.009,
    cardThresholdOfGross: 0.25,
    cardCreditRate: 0.15,
    cardDebitRate: 0.30,
    cardBaseLimitLow: 3000000,
    cardBaseLimitHigh: 2500000,
    cardChildAddLow: 500000,
    cardChildAddHigh: 250000,
    cardChildAddMaxLow: 1000000,
    cardChildAddMaxHigh: 500000,
    rentLimit: 10000000,
    rentGrossCap: 80000000,
    rentRateLow: 0.17,
    rentRateHigh: 0.15,
    rentRateGrossSplit: 55000000,
    pensionSavingsCap: 6000000,
    pensionTotalCap: 9000000,
    pensionRateLow: 0.15,
    pensionRateHigh: 0.12,
    pensionRateGrossSplit: 55000000,
    earnedCreditThreshold: 1300000,
    localTaxRate: 0.10,
    standardCredit: 130000,
    marriageCredit: 500000,
    smeCap: 2000000,
    insuranceCap: 1000000,
    insuranceRate: 0.12,
    medicalThreshold: 0.03,
    medicalFamilyCap: 7000000,
    specialCreditRate: 0.15,
    donationIncomeCap: 0.30,
    donationSplit: 10000000,
    donationRateHigh: 0.30
  };

  var BRACKETS = [
    { upTo: 14000000, rate: 0.06, base: 0 },
    { upTo: 50000000, rate: 0.15, base: 840000 },
    { upTo: 88000000, rate: 0.24, base: 6240000 },
    { upTo: 150000000, rate: 0.35, base: 15360000 },
    { upTo: 300000000, rate: 0.38, base: 37060000 },
    { upTo: 500000000, rate: 0.40, base: 94060000 },
    { upTo: 1000000000, rate: 0.42, base: 174060000 },
    { upTo: Infinity, rate: 0.45, base: 384060000 }
  ];

  function toNumber(value) {
    if (value === null || value === undefined) return NaN;
    if (typeof value === 'number') return value;
    var cleaned = String(value).replace(/,/g, '').trim();
    if (cleaned === '') return NaN;
    return Number(cleaned);
  }

  function optNumber(value) {
    if (value === null || value === undefined) return 0;
    if (typeof value === 'string' && value.trim() === '') return 0;
    var n = toNumber(value);
    return isFinite(n) ? n : NaN;
  }

  /** 근로소득공제 (소득세법 제47조) */
  function earnedIncomeDeduction(gross) {
    var d;
    if (gross <= 5000000) d = gross * 0.70;
    else if (gross <= 15000000) d = 3500000 + (gross - 5000000) * 0.40;
    else if (gross <= 45000000) d = 7500000 + (gross - 15000000) * 0.15;
    else if (gross <= 100000000) d = 12000000 + (gross - 45000000) * 0.05;
    else d = 14750000 + (gross - 100000000) * 0.02;
    d = Math.min(d, 20000000);
    return Math.min(Math.round(d), gross);
  }

  /** 종합소득세 기본세율 산출세액 */
  function bracketTax(taxBase) {
    if (taxBase <= 0) return 0;
    for (var i = 0; i < BRACKETS.length; i++) {
      var b = BRACKETS[i];
      if (taxBase <= b.upTo) {
        var prev = i === 0 ? 0 : BRACKETS[i - 1].upTo;
        return Math.round(b.base + (taxBase - prev) * b.rate);
      }
    }
    return 0;
  }

  /** 근로소득세액공제 한도 (총급여 기준) */
  function earnedCreditLimit(gross) {
    if (gross <= 33000000) return 740000;
    if (gross <= 70000000) return Math.max(660000, 740000 - (gross - 33000000) * 0.008);
    if (gross <= 120000000) return Math.max(500000, 660000 - (gross - 70000000) * 0.5);
    return Math.max(200000, 500000 - (gross - 120000000) * 0.5);
  }

  /** 신용카드 등 소득공제 한도 (2026년 귀속, 자녀 수 가산) */
  function cardDeductionLimit(gross, children) {
    var low = gross <= 70000000;
    var base = low ? RATES.cardBaseLimitLow : RATES.cardBaseLimitHigh;
    var add = low ? (children >= 2 ? RATES.cardChildAddMaxLow : (children === 1 ? RATES.cardChildAddLow : 0))
                  : (children >= 2 ? RATES.cardChildAddMaxHigh : (children === 1 ? RATES.cardChildAddHigh : 0));
    return base + add;
  }

  /** 자녀세액공제 (2026년 귀속: 9세 이상 자녀) */
  function childTaxCredit(children9) {
    if (children9 <= 0) return 0;
    if (children9 === 1) return 250000;
    if (children9 === 2) return 550000;
    return 550000 + (children9 - 2) * 400000;
  }

  function compute(input) {
    input = input || {};

    var gross = toNumber(input.salary);
    if (!isFinite(gross) || gross <= 0) return { error: '총급여를 0보다 큰 숫자로 입력하세요.' };
    if (gross > 10000000000) return { error: '총급여가 너무 큽니다.' };
    gross = Math.round(gross);

    var dependents = optNumber(input.dependents);
    if (!isFinite(dependents) || dependents < 0 || dependents > 20 || Math.floor(dependents) !== dependents) {
      return { error: '부양가족 수는 0~20 사이의 정수로 입력하세요.' };
    }
    var children = optNumber(input.children);
    if (!isFinite(children) || children < 0 || children > 20 || Math.floor(children) !== children) {
      return { error: '자녀 수는 0~20 사이의 정수로 입력하세요.' };
    }
    var children9 = optNumber(input.children9);
    if (!isFinite(children9) || children9 < 0 || children9 > 20 || Math.floor(children9) !== children9) {
      return { error: '9세 이상 자녀 수는 0~20 사이의 정수로 입력하세요.' };
    }
    if (children9 > children) return { error: '9세 이상 자녀 수는 전체 자녀 수보다 클 수 없습니다.' };

    var card = optNumber(input.creditCard);
    var debit = optNumber(input.debitCard);
    var rent = optNumber(input.monthlyRent);
    var pension = optNumber(input.pension);
    var irp = optNumber(input.irp);
    var prepaid = optNumber(input.prepaid);
    var insurance = optNumber(input.insurance);
    var medicalSelf = optNumber(input.medicalSelf);
    var medicalFamily = optNumber(input.medicalFamily);
    var education = optNumber(input.education);
    var donation = optNumber(input.donation);
    var smeRate = input.sme === 'youth' ? 0.9 : (input.sme === 'other' ? 0.7 : 0);
    var smePayRaw = String(input.smePay === null || input.smePay === undefined ? '' : input.smePay).trim();
    var smePay = smeRate > 0 ? (smePayRaw === '' ? gross : toNumber(smePayRaw)) : 0;
    var names = ['creditCard', 'debitCard', 'monthlyRent', 'pension', 'irp', 'prepaid', 'insurance', 'medicalSelf', 'medicalFamily', 'education', 'donation', 'smePay'];
    var labels = ['신용카드 사용액', '체크카드·현금영수증 사용액', '월세액', '연금저축 납입액', 'IRP 납입액', '기납부세액', '보장성 보험료', '본인 등 의료비', '그 밖의 가족 의료비', '교육비', '기부금', '감면 대상 급여'];
    var values = [card, debit, rent, pension, irp, prepaid, insurance, medicalSelf, medicalFamily, education, donation, smePay];
    for (var i = 0; i < names.length; i++) {
      if (!isFinite(values[i]) || values[i] < 0) return { error: labels[i] + '을(를) 0 이상의 숫자로 입력하세요.' };
      if (values[i] > 10000000000) return { error: labels[i] + '이(가) 너무 큽니다.' };
    }
    card = Math.round(card); debit = Math.round(debit); rent = Math.round(rent);
    pension = Math.round(pension); irp = Math.round(irp); prepaid = Math.round(prepaid);

    if (smePay > gross) return { error: '감면 대상 급여는 총급여보다 클 수 없습니다.' };

    // 1) 근로소득공제 → 근로소득금액
    var earnedDeduction = earnedIncomeDeduction(gross);
    var earnedIncome = gross - earnedDeduction;

    // 2) 인적공제 (본인 + 부양가족)
    var people = 1 + dependents;
    var personalDeduction = people * RATES.basicDeductionPerPerson;

    // 3) 연금보험료공제·특별소득공제 (근로자 부담 4대보험 추정)
    var pensionBase = Math.min(gross, RATES.pensionBaseMonthlyCap * 12);
    var nationalPension = Math.round(pensionBase * RATES.pensionEmployee);
    var healthInsurance = Math.round(gross * RATES.healthEmployee);
    var longTermCare = Math.round(healthInsurance * RATES.longTermCareOfHealth);
    var employmentInsurance = Math.round(gross * RATES.employmentEmployee);
    var specialDeduction = healthInsurance + longTermCare + employmentInsurance;

    // 4) 신용카드 등 소득공제
    var cardThreshold = Math.round(gross * RATES.cardThresholdOfGross);
    var cardLimit = cardDeductionLimit(gross, children);
    var cardRaw = 0;
    var creditExcess = 0;
    var debitExcess = 0;
    var totalCardUse = card + debit;
    if (totalCardUse > cardThreshold) {
      var excess = totalCardUse - cardThreshold;
      // 최저사용금액(25%)은 공제율이 낮은 신용카드 사용분부터 채운다 (조특법 제126조의2 제2항)
      debitExcess = Math.min(debit, excess);
      creditExcess = excess - debitExcess;
      cardRaw = Math.round(creditExcess * RATES.cardCreditRate + debitExcess * RATES.cardDebitRate);
    }
    var cardDeduction = Math.min(cardRaw, cardLimit);

    // 5) 특별세액공제·월세 세액공제
    var insuranceCredit = Math.round(Math.min(insurance, RATES.insuranceCap) * RATES.insuranceRate);
    // 의료비: 총급여 3%를 그 밖의 가족 의료비에서 먼저 빼고, 모자란 만큼 본인 등 의료비에서 뺀다 (소득세법 제59조의4 제2항)
    var medicalFloor = gross * RATES.medicalThreshold;
    var medicalBase = Math.min(Math.max(0, medicalFamily - medicalFloor), RATES.medicalFamilyCap) +
      Math.max(0, medicalSelf - Math.max(0, medicalFloor - medicalFamily));
    var medicalCredit = Math.round(medicalBase * RATES.specialCreditRate);
    var educationCredit = Math.round(education * RATES.specialCreditRate);
    var donationBase = Math.min(donation, earnedIncome * RATES.donationIncomeCap);
    var donationCredit = Math.round(Math.min(donationBase, RATES.donationSplit) * RATES.specialCreditRate +
      Math.max(0, donationBase - RATES.donationSplit) * RATES.donationRateHigh);

    var rentEligible = gross <= RATES.rentGrossCap;
    var rentUsed = rentEligible ? Math.min(rent, RATES.rentLimit) : 0;
    var rentRate = gross <= RATES.rentRateGrossSplit ? RATES.rentRateLow : RATES.rentRateHigh;
    var rentCredit = Math.round(rentUsed * rentRate);

    var pensionSavingsUsed = Math.min(pension, RATES.pensionSavingsCap);
    var pensionBaseUsed = Math.min(pensionSavingsUsed + irp, RATES.pensionTotalCap);
    var pensionRate = gross <= RATES.pensionRateGrossSplit ? RATES.pensionRateLow : RATES.pensionRateHigh;
    var pensionCredit = Math.round(pensionBaseUsed * pensionRate);

    var childrenCredit = childTaxCredit(children9);
    var marriageCredit = input.marriage === 'yes' ? RATES.marriageCredit : 0;
    var earnedLimit = Math.round(earnedCreditLimit(gross));
    var smeShare = smeRate > 0 ? smePay / gross : 0;

    // 6) 과세표준·산출세액·감면·세액공제. special: 특별소득공제, itemized: 특별·월세 세액공제(또는 표준세액공제)
    function settle(special, itemized) {
      var s = {};
      s.totalIncomeDeduction = personalDeduction + nationalPension + special + cardDeduction;
      s.taxBase = Math.max(0, earnedIncome - s.totalIncomeDeduction);
      s.calculatedTax = bracketTax(s.taxBase);
      s.smeReduction = Math.min(Math.round(s.calculatedTax * smeShare * smeRate), RATES.smeCap);
      var raw = s.calculatedTax <= RATES.earnedCreditThreshold
        ? s.calculatedTax * 0.55
        : 715000 + (s.calculatedTax - RATES.earnedCreditThreshold) * 0.30;
      s.earnedBefore = Math.round(Math.min(raw, earnedLimit));
      s.earnedCredit = s.calculatedTax > 0 ? Math.round(s.earnedBefore * (1 - s.smeReduction / s.calculatedTax)) : 0;
      s.creditsSum = s.earnedCredit + pensionCredit + childrenCredit + marriageCredit + itemized;
      s.appliedCredits = Math.min(s.creditsSum, s.calculatedTax - s.smeReduction);
      s.determinedIncomeTax = Math.max(0, s.calculatedTax - s.smeReduction - s.appliedCredits);
      return s;
    }

    // 7) 항목별 공제와 표준세액공제 13만 원 중 세금이 적은 쪽
    var itemizedPlan = settle(specialDeduction, rentCredit + insuranceCredit + medicalCredit + educationCredit + donationCredit);
    var standardPlan = settle(0, RATES.standardCredit);
    var useStandard = standardPlan.determinedIncomeTax < itemizedPlan.determinedIncomeTax;
    var plan = useStandard ? standardPlan : itemizedPlan;
    var standardCredit = useStandard ? RATES.standardCredit : 0;
    if (useStandard) {
      specialDeduction = 0;
      rentUsed = rentCredit = insuranceCredit = medicalCredit = educationCredit = donationCredit = 0;
    }
    var totalIncomeDeduction = plan.totalIncomeDeduction;
    var taxBase = plan.taxBase;
    var calculatedTax = plan.calculatedTax;
    var smeReduction = plan.smeReduction;
    var earnedCredit = plan.earnedCredit;
    var creditsSum = plan.creditsSum;
    var appliedCredits = plan.appliedCredits;
    var determinedIncomeTax = plan.determinedIncomeTax;
    var localIncomeTax = Math.round(determinedIncomeTax * RATES.localTaxRate);
    var determinedTotal = determinedIncomeTax + localIncomeTax;

    // 8) 차감징수액 (양수 = 환급, 음수 = 추가 납부)
    var balance = prepaid - determinedTotal;
    var isRefund = balance > 0;
    var isDue = balance < 0;
    var refund = isRefund ? balance : 0;
    var due = isDue ? -balance : 0;

    return {
      gross: gross,
      dependents: dependents,
      people: people,
      children: children,
      children9: children9,
      earnedDeduction: earnedDeduction,
      earnedIncome: earnedIncome,
      personalDeduction: personalDeduction,
      nationalPension: nationalPension,
      healthInsurance: healthInsurance,
      longTermCare: longTermCare,
      employmentInsurance: employmentInsurance,
      specialDeduction: specialDeduction,
      card: card,
      debit: debit,
      cardThreshold: cardThreshold,
      cardLimit: cardLimit,
      creditExcess: creditExcess,
      debitExcess: debitExcess,
      cardRaw: cardRaw,
      cardDeduction: cardDeduction,
      totalIncomeDeduction: totalIncomeDeduction,
      taxBase: taxBase,
      calculatedTax: calculatedTax,
      earnedLimit: earnedLimit,
      earnedCredit: earnedCredit,
      pension: pension,
      irp: irp,
      pensionSavingsUsed: pensionSavingsUsed,
      pensionBaseUsed: pensionBaseUsed,
      pensionRate: pensionRate,
      pensionCredit: pensionCredit,
      rent: rent,
      rentEligible: rentEligible,
      rentUsed: rentUsed,
      rentRate: rentRate,
      rentCredit: rentCredit,
      childrenCredit: childrenCredit,
      marriageCredit: marriageCredit,
      insuranceCredit: insuranceCredit,
      medicalCredit: medicalCredit,
      educationCredit: educationCredit,
      donationCredit: donationCredit,
      useStandard: useStandard,
      standardCredit: standardCredit,
      smeRate: smeRate,
      smePay: smePay,
      smeReduction: smeReduction,
      earnedBefore: plan.earnedBefore,
      creditsSum: creditsSum,
      appliedCredits: appliedCredits,
      determinedIncomeTax: determinedIncomeTax,
      localIncomeTax: localIncomeTax,
      determinedTotal: determinedTotal,
      prepaid: prepaid,
      balance: balance,
      isRefund: isRefund,
      isDue: isDue,
      refund: refund,
      due: due
    };
  }

  // ---------- 표시 도우미 ----------
  function fmtNum(n) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    return Math.round(n).toLocaleString('ko-KR');
  }

  function fmtWon(n) {
    if (n === null || n === undefined || !isFinite(n)) return '—';
    return fmtNum(n) + '원';
  }

  function fmtMan(n) {
    if (!isFinite(n)) return '—';
    var man = n / 10000;
    var txt = Math.abs(man) >= 100 ? Math.round(man).toLocaleString('ko-KR') : (Math.round(man * 10) / 10).toLocaleString('ko-KR');
    return txt + '만 원';
  }

  function pctText(part, whole) {
    if (!isFinite(part) || !isFinite(whole) || whole <= 0) return '0%';
    return (Math.round(part / whole * 1000) / 10).toLocaleString('ko-KR') + '%';
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function summaryText(r) {
    if (!r || r.error) return '';
    if (r.isRefund) {
      return '연말정산 예상 환급액 ' + fmtWon(r.refund) + ' (총급여 ' + fmtWon(r.gross) + ' · 결정세액 ' + fmtWon(r.determinedTotal) + ' · 기납부 ' + fmtWon(r.prepaid) + ')';
    }
    if (r.isDue) {
      return '연말정산 추가 납부 예상 ' + fmtWon(r.due) + ' (총급여 ' + fmtWon(r.gross) + ' · 결정세액 ' + fmtWon(r.determinedTotal) + ' · 기납부 ' + fmtWon(r.prepaid) + ')';
    }
    return '연말정산 납부·환급 없음 (총급여 ' + fmtWon(r.gross) + ' · 결정세액 ' + fmtWon(r.determinedTotal) + ')';
  }

  function limitRow(id, label, used, limit, extra) {
    var pct = limit > 0 ? Math.min(100, used / limit * 100) : 0;
    var cls = 'limit-bar-fill';
    if (pct >= 100) cls += ' warn';
    return '<div class="limit-wrap" data-limit-item="' + id + '">' +
      '<p class="limit-status" id="out-limit-' + id + '-label" style="margin-top:0">' + escapeHtml(label) + ' — ' + escapeHtml(pctText(used, limit)) +
      ' <span class="muted">(' + fmtWon(used) + ' / ' + fmtWon(limit) + ')</span></p>' +
      '<div class="limit-bar" role="img" aria-label="' + escapeHtml(label + ' ' + pctText(used, limit)) + '"><div class="' + cls + '" id="out-limit-' + id + '-fill" style="width:' + pct.toFixed(1) + '%"></div></div>' +
      (extra ? '<p class="limit-status" id="out-limit-' + id + '-note">' + extra + '</p>' : '') +
      '</div>';
  }

  function render(r) {
    var box = document.getElementById('yt-result');
    if (!box) return;

    if (r.error) {
      global.MOA_RESULT_DATA = null;
      box.innerHTML = '<div class="result-badge error" id="result-badge">입력 확인</div>' +
        '<p class="mt-0 mb-0">' + escapeHtml(r.error) + '</p>';
      return;
    }

    var badgeText, badgeClass;
    if (r.isRefund) { badgeText = '환급 예상'; badgeClass = 'free'; }
    else if (r.isDue) { badgeText = '추가 납부 예상'; badgeClass = 'taxed'; }
    else { badgeText = '납부·환급 없음'; badgeClass = 'free'; }

    var mainLabel = r.isDue ? '예상 추가 납부액 (소득세+지방소득세)' : '예상 환급액 (소득세+지방소득세)';
    var mainValue = r.isDue ? fmtWon(r.due) : fmtWon(r.refund);

    var html = '';
    html += '<div class="result-badge ' + badgeClass + '" id="result-badge">' + badgeText + ' · 총급여 ' + fmtMan(r.gross) + '</div>';
    html += '<div class="result-main">';
    html += '  <span class="result-label" id="out-main-label">' + mainLabel + '</span>';
    html += '  <span class="result-value" id="out-main">' + mainValue + '</span>';
    html += '</div>';

    var sub = '결정세액 <strong>' + fmtWon(r.determinedTotal) + '</strong>(소득세 ' + fmtWon(r.determinedIncomeTax) + ' + 지방소득세 ' + fmtWon(r.localIncomeTax) + ')과 ' +
      '기납부세액 <strong>' + fmtWon(r.prepaid) + '</strong>의 차이입니다. ';
    if (r.isRefund) sub += '돌려받을 금액이 <strong>' + fmtWon(r.refund) + '</strong>으로 예상됩니다.';
    else if (r.isDue) sub += '<strong>' + fmtWon(r.due) + '</strong>을 더 낼 것으로 예상됩니다.';
    else sub += '낼 세금과 이미 낸 세금이 같습니다.';
    html += '<p class="result-sub" id="out-summary">' + sub + '</p>';

    html += '<div class="stat-grid cols-3">';
    html += '  <div class="stat"><div class="stat-label">과세표준</div><div class="stat-value" id="out-tax-base">' + fmtWon(r.taxBase) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">산출세액</div><div class="stat-value" id="out-calculated">' + fmtWon(r.calculatedTax) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">' + (r.smeReduction ? '세액감면·공제' : '세액공제 합계') + '</div><div class="stat-value" id="out-credits">' + fmtWon(r.smeReduction + r.appliedCredits) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">결정세액 (소득세+지방세)</div><div class="stat-value" id="out-determined">' + fmtWon(r.determinedTotal) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">기납부세액</div><div class="stat-value" id="out-prepaid">' + fmtWon(r.prepaid) + '</div></div>';
    html += '  <div class="stat"><div class="stat-label">' + (r.isDue ? '추가 납부' : '환급') + '</div><div class="stat-value' + (r.isDue ? ' neg' : '') + '" id="out-balance">' + fmtWon(Math.abs(r.balance)) + '</div></div>';
    html += '</div>';

    if (r.useStandard) {
      html += '<div class="note-box" id="out-standard"><strong>표준세액공제 13만 원을 적용했습니다.</strong> 건강·고용보험료 소득공제, 보험료·의료비·교육비·기부금·월세 공제를 쓰는 것보다 세금이 적거나, 넣은 항목이 적은 경우입니다.</div>';
    }
    if (r.smeRate) {
      html += '<div class="note-box" id="out-sme"><strong>중소기업 취업자 감면 ' + fmtWon(r.smeReduction) + '</strong> — 이 감면 때문에 근로소득세액공제가 ' + fmtWon(r.earnedBefore) + '에서 ' + fmtWon(r.earnedCredit) + '으로 줄어, 실제로 덜 내는 세금은 감면액보다 작습니다. 매달 급여에서 이미 감면받았다면 기납부세액도 그만큼 적어야 합니다.</div>';
    }

    // ---- 공제 한도 달성률 ----
    html += '<h3 class="sub-title" id="out-limits-title">공제 한도 달성률</h3>';
    html += '<div id="out-limits">';
    html += limitRow('card', '신용카드 등 소득공제 한도', r.cardDeduction, r.cardLimit,
      '공제 대상 사용액 ' + fmtWon(r.cardThreshold) + ' 초과분 기준(신용카드 15%·체크·현금 30%) · 한도 ' + fmtMan(r.cardLimit) + (r.children > 0 ? ' (자녀 ' + r.children + '명 가산)' : ''));
    if (r.rentEligible) {
      html += limitRow('rent', '월세 세액공제 한도', r.rentUsed, RATES.rentLimit,
        '공제율 ' + Math.round(r.rentRate * 100) + '% → 세액공제 ' + fmtWon(r.rentCredit) + ' (총급여 ' + fmtMan(r.gross) + ')');
    } else {
      html += limitRow('rent', '월세 세액공제 한도', 0, RATES.rentLimit,
        '총급여 8,000만 원 초과 — 월세 세액공제 대상이 아닙니다.');
    }
    html += limitRow('pension', '연금계좌 세액공제 한도', r.pensionBaseUsed, RATES.pensionTotalCap,
      '연금저축 ' + fmtMan(r.pensionSavingsUsed) + ' + IRP ' + fmtMan(r.irp) + ' · 공제율 ' + Math.round(r.pensionRate * 100) + '% → 세액공제 ' + fmtWon(r.pensionCredit));
    html += limitRow('earned', '근로소득세액공제 한도', r.earnedCredit, r.earnedLimit,
      '산출세액 기준 공제액 ' + fmtWon(r.earnedCredit) + ' (한도 ' + fmtMan(r.earnedLimit) + ')');
    html += '</div>';

    // ---- 소득공제 내역 ----
    html += '<h3 class="sub-title" id="out-deduction-table-title">소득공제 내역</h3>';
    html += '<div class="table-scroll"><table class="info" id="out-deduction-table"><thead><tr><th scope="col">구분</th><th scope="col">금액</th><th scope="col">비고</th></tr></thead><tbody>';
    html += '<tr><td>근로소득공제</td><td>' + fmtWon(r.earnedDeduction) + '</td><td>총급여 구간별 70~2% (한도 2,000만 원)</td></tr>';
    html += '<tr><td>인적공제 (기본공제)</td><td>' + fmtWon(r.personalDeduction) + '</td><td>본인 포함 ' + r.people + '명 × 150만 원</td></tr>';
    html += '<tr><td>연금보험료공제 (국민연금)</td><td>' + fmtWon(r.nationalPension) + '</td><td>근로자 4.75% 추정 (기준소득월액 상한 659만 원)</td></tr>';
    html += '<tr><td>특별소득공제 (건강·장기요양·고용보험)</td><td>' + fmtWon(r.specialDeduction) + '</td><td>' + (r.useStandard ? '표준세액공제를 골라 쓰지 않음 · ' : '') + '건강보험 ' + fmtWon(r.healthInsurance) + ' · 장기요양 ' + fmtWon(r.longTermCare) + ' · 고용보험 ' + fmtWon(r.employmentInsurance) + '</td></tr>';
    html += '<tr><td>신용카드 등 소득공제</td><td>' + fmtWon(r.cardDeduction) + '</td><td>총급여 25%(' + fmtWon(r.cardThreshold) + ') 초과분 · 한도 ' + fmtWon(r.cardLimit) + '</td></tr>';
    html += '<tr><td><strong>소득공제 합계</strong></td><td><strong>' + fmtWon(r.totalIncomeDeduction) + '</strong></td><td>근로소득금액 ' + fmtWon(r.earnedIncome) + ' − ' + fmtWon(r.totalIncomeDeduction) + ' = 과세표준 ' + fmtWon(r.taxBase) + '</td></tr>';
    html += '</tbody></table></div>';

    // ---- 세액공제 내역 ----
    html += '<h3 class="sub-title" id="out-credit-table-title">세액공제 내역</h3>';
    html += '<div class="table-scroll"><table class="info" id="out-credit-table"><thead><tr><th scope="col">구분</th><th scope="col">세액공제</th><th scope="col">비고</th></tr></thead><tbody>';
    function row(name, amount, note) {
      return amount ? '<tr><td>' + name + '</td><td>' + fmtWon(amount) + '</td><td>' + note + '</td></tr>' : '';
    }
    html += row('중소기업 취업자 감면', r.smeReduction, '감면 대상 급여 ' + fmtWon(r.smePay) + ' · 감면율 ' + Math.round(r.smeRate * 100) + '% · 연 200만 원 한도');
    html += '<tr><td>근로소득세액공제</td><td>' + fmtWon(r.earnedCredit) + '</td><td>산출세액 ' + fmtWon(r.calculatedTax) + ' → 한도 ' + fmtWon(r.earnedLimit) + ' 적용</td></tr>';
    html += '<tr><td>연금계좌 세액공제</td><td>' + fmtWon(r.pensionCredit) + '</td><td>납입 ' + fmtWon(r.pensionBaseUsed) + ' × ' + Math.round(r.pensionRate * 100) + '%</td></tr>';
    html += '<tr><td>월세 세액공제</td><td>' + fmtWon(r.rentCredit) + '</td><td>' + (r.useStandard ? '표준세액공제를 골라 쓰지 않음' : r.rentEligible ? '월세 ' + fmtWon(r.rentUsed) + ' × ' + Math.round(r.rentRate * 100) + '%' : '총급여 8,000만 원 초과로 대상 아님') + '</td></tr>';
    html += '<tr><td>자녀세액공제</td><td>' + fmtWon(r.childrenCredit) + '</td><td>9세 이상 자녀 ' + r.children9 + '명</td></tr>';
    html += row('혼인세액공제', r.marriageCredit, '2026년 혼인신고 · 생애 1회');
    html += row('보장성 보험료 세액공제', r.insuranceCredit, '100만 원 한도 × 12%');
    html += row('의료비 세액공제', r.medicalCredit, '총급여 3% 초과분 × 15%');
    html += row('교육비 세액공제', r.educationCredit, '교육비 × 15%');
    html += row('기부금 세액공제', r.donationCredit, '1,000만 원까지 15% · 초과분 30%');
    html += row('표준세액공제', r.standardCredit, '항목별 공제 대신 적용');
    html += '<tr><td><strong>세액공제 합계</strong></td><td><strong>' + fmtWon(r.appliedCredits) + '</strong></td><td>산출세액 한도 내 적용' + (r.creditsSum > r.appliedCredits ? ' (계산 공제 ' + fmtWon(r.creditsSum) + '은 산출세액 초과)' : '') + '</td></tr>';
    html += '</tbody></table></div>';

    // ---- 계산식 ----
    html += '<div class="calc-formula" id="out-formula">';
    html += '<strong>근로소득금액</strong> = 총급여 ' + fmtWon(r.gross) + ' − 근로소득공제 ' + fmtWon(r.earnedDeduction) + ' = <strong>' + fmtWon(r.earnedIncome) + '</strong><br>';
    html += '<strong>과세표준</strong> = 근로소득금액 ' + fmtWon(r.earnedIncome) + ' − 소득공제 ' + fmtWon(r.totalIncomeDeduction) + ' = <strong>' + fmtWon(r.taxBase) + '</strong><br>';
    html += '<strong>산출세액</strong> = 기본세율 적용 → <strong>' + fmtWon(r.calculatedTax) + '</strong><br>';
    html += '<strong>결정세액</strong> = 산출세액 ' + fmtWon(r.calculatedTax) + (r.smeReduction ? ' − 감면 ' + fmtWon(r.smeReduction) : '') + ' − 세액공제 ' + fmtWon(r.appliedCredits) + ' = ' + fmtWon(r.determinedIncomeTax) + ' + 지방소득세 10% ' + fmtWon(r.localIncomeTax) + ' = <strong>' + fmtWon(r.determinedTotal) + '</strong><br>';
    html += '<strong>' + (r.isDue ? '추가 납부' : '환급') + '</strong> = 기납부세액 ' + fmtWon(r.prepaid) + ' − 결정세액 ' + fmtWon(r.determinedTotal) + ' = <strong>' + (r.isDue ? '−' : '') + fmtWon(Math.abs(r.balance)) + '</strong>';
    html += '</div>';

    html += '<div class="note-box" id="out-privacy">입력한 값은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. 이 결과는 <strong>2026년 귀속 연말정산</strong> 기준의 참고용 추정치입니다. 전통시장·대중교통·도서공연 추가공제, 주택자금공제, 난임 의료비 우대율, 고향사랑·정치자금 기부금, 소득공제 종합한도는 반영하지 않았습니다. 4대보험료 공제는 총급여로 추정한 값이므로 실제 급여명세서·간소화자료와 다를 수 있습니다. 실제 환급·추징액은 국세청 홈택스 연말정산 간소화자료와 회사 정산 결과로 확인하세요.</div>';

    global.MOA_RESULT_DATA = function () {
      var mainLabelCard = r.isDue ? '추가 납부액' : '예상 환급액';
      return {
        toolId: 'year-end-tax-calculator',
        title: '연말정산 예상 환급액 계산기',
        subtitle: '총급여 ' + fmtMan(r.gross) + ' · 부양가족 ' + r.dependents + '명 · 자녀 ' + r.children + '명 · 신용카드 ' + fmtMan(r.card),
        main: {
          label: mainLabelCard,
          value: fmtWon(Math.abs(r.balance)),
          note: '결정세액 ' + fmtWon(r.determinedTotal) + ' · 기납부 ' + fmtWon(r.prepaid)
        },
        items: [
          { label: '과세표준', value: fmtWon(r.taxBase) },
          { label: '산출세액', value: fmtWon(r.calculatedTax) },
          { label: r.smeReduction ? '감면·세액공제' : '세액공제', value: fmtWon(r.smeReduction + r.appliedCredits) },
          { label: '결정세액', value: fmtWon(r.determinedTotal), emphasis: true }
        ],
        footnote: '2026년 귀속 기준 참고용 추정치'
      };
    };
    box.innerHTML = html;
  }

  // ---------- 화면 연결 ----------
  // '예시 넣기' 버튼에서만 채우는 예시 값. 초기 상태와 초기화는 빈칸(계산값 0)입니다.
  var DEFAULTS = {
    salary: '50000000',
    dependents: '1',
    children: '1',
    children9: '1',
    creditCard: '15000000',
    debitCard: '3000000',
    monthlyRent: '6000000',
    pension: '4000000',
    irp: '0',
    prepaid: '1500000',
    sme: 'none',
    smePay: '',
    marriage: 'no',
    insurance: '0',
    medicalSelf: '0',
    medicalFamily: '0',
    education: '0',
    donation: '0'
  };

  var ZERO = {
    label: '예상 환급액 (소득세+지방소득세)',
    value: '0원',
    hint: '총급여를 입력하면 연말정산 예상 환급액(또는 추가 납부액)을 바로 계산합니다.',
    stats: [['과세표준', '0원'], ['산출세액', '0원'], ['세액공제 합계', '0원'], ['결정세액 (소득세+지방세)', '0원'], ['기납부세액', '0원']]
  };

  var FIELD_IDS = {
    salary: 'yt-salary',
    dependents: 'yt-dependents',
    children: 'yt-children',
    children9: 'yt-children9',
    creditCard: 'yt-card',
    debitCard: 'yt-debit',
    monthlyRent: 'yt-rent',
    pension: 'yt-pension',
    irp: 'yt-irp',
    prepaid: 'yt-prepaid',
    sme: 'yt-sme',
    smePay: 'yt-sme-pay',
    marriage: 'yt-marriage',
    insurance: 'yt-insurance',
    medicalSelf: 'yt-medical-self',
    medicalFamily: 'yt-medical-family',
    education: 'yt-education',
    donation: 'yt-donation'
  };

  function initDom() {
    var form = document.getElementById('yt-form');
    if (!form) return;

    function setField(id, value) {
      var el = document.getElementById(id);
      if (el) el.value = value;
    }

    function readInputs() {
      var out = {};
      Object.keys(FIELD_IDS).forEach(function (key) {
        var el = document.getElementById(FIELD_IDS[key]);
        out[key] = el ? el.value : '';
      });
      return out;
    }

    function applyDefaults() {
      Object.keys(DEFAULTS).forEach(function (key) { setField(FIELD_IDS[key], DEFAULTS[key]); });
    }

    var lastResult = null;
    function calculate() {
      var salaryEl = document.getElementById('yt-salary');
      if (String(salaryEl ? salaryEl.value : '').trim() === '') {
        lastResult = null;
        MoaZero.show(document.getElementById('yt-result'), ZERO);
        return;
      }
      var r = compute(readInputs());
      lastResult = r;
      render(r);
    }

    form.addEventListener('input', calculate);
    form.addEventListener('change', calculate);
    form.addEventListener('submit', function (e) { e.preventDefault(); calculate(); });

    var resetBtn = document.getElementById('yt-reset');
    var exampleBtn = document.getElementById('yt-example');
    var copyBtn = document.getElementById('yt-copy');

    if (resetBtn) resetBtn.addEventListener('click', function () { form.reset(); calculate(); });
    if (exampleBtn) exampleBtn.addEventListener('click', function () { applyDefaults(); calculate(); });
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var text = summaryText(lastResult);
        var label = '결과 복사';
        function done(ok) {
          copyBtn.textContent = ok ? '복사됨' : '복사 실패';
          setTimeout(function () { copyBtn.textContent = label; }, 1500);
        }
        if (!text) { done(false); return; }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
        } else { done(false); }
      });
    }

    calculate();
  }

  global.MoaYearEndTax = {
    RATES: RATES,
    DEFAULTS: DEFAULTS,
    earnedIncomeDeduction: earnedIncomeDeduction,
    bracketTax: bracketTax,
    earnedCreditLimit: earnedCreditLimit,
    cardDeductionLimit: cardDeductionLimit,
    childTaxCredit: childTaxCredit,
    compute: compute,
    summaryText: summaryText
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDom);
  } else {
    initDom();
  }
})(window);
