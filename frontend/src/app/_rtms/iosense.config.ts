// Where every dashboard field lives on the LG IOsense server: the device (devID)
// that stores it and the sensor (column id) inside that device. Taken from the
// device "Sensors Config" screens and the devices/1/20 responses; see iosense.md.

export const IOSENSE = {
  // Set at build time; see frontend/.env.example.
  apiUrl: (process.env.NEXT_PUBLIC_IOSENSE_API_URL ?? "http://10.102.120.46:3002").replace(/\/+$/, ""),
  organisation: process.env.NEXT_PUBLIC_IOSENSE_ORGANISATION ?? "http://10.102.120.46",
  dataSource: process.env.NEXT_PUBLIC_RTMS_DATA_SOURCE === "live" ? ("live" as const) : ("snapshot" as const),
  pageSize: 200,
  testLogDays: Number(process.env.NEXT_PUBLIC_RTMS_TESTLOG_DAYS ?? 180),
};

// Read-only calls. The LGEC updateTestLogs endpoint writes data and must never be called from here.
export const ENDPOINTS = {
  // GET → {success, token: "Bearer …", organisation, userId}; SSO token from IOsense Profile → Generate Token
  retrieveSsoToken: (ssoToken: string) => `/api/retrieve-sso-token/${encodeURIComponent(ssoToken)}`,
  getRows: "/api/account/table/getRows3", // PUT {devID, limit, page, rawData, exactMatch}
  testLogs: (page: number, limit: number) => `/api/account/LGEC/testLogs/${page}/${limit}`, // PUT {startTime, endTime, devID, search}
  // GET → {success, data: ErrcRow[], totalCount}; one product category per call
  errc: (categoryId: string, skip: number, limit: number) =>
    `/api/account/LGEC/errc?categoryId=${encodeURIComponent(categoryId)}&skip=${skip}&limit=${limit}`,
  errcSuggestions: (categoryId: string, status: ErrcSuggestionStatus, skip: number, limit: number) =>
    `/api/account/LGEC/errc/suggestions?categoryId=${encodeURIComponent(categoryId)}&status=${status}&skip=${skip}&limit=${limit}`,
};

// ERRC suggestion states the server filters on (one call each)
export const ERRC_SUGGESTION_STATUSES = ["open", "accepted", "rejected"] as const;
export type ErrcSuggestionStatus = (typeof ERRC_SUGGESTION_STATUSES)[number];

// IOsense product-category ids (the categoryId on test run logs and ERRC records), from the server's category
// list. Live mode also picks up any other id it sees on a test run log. Left out on purpose: "Others"
// (cba67dd0-…) and the Faclon test categories "Testing Category" (91e1b9da-…), "Testing Category 2"
// (73b71ec6-…) and "Testing Category 3" (5fcd472c-…).
export const CATEGORY_IDS: Record<string, string> = {
  "2db5f316-30e8-4fcb-9259-adcdba03cf65": "Air Conditioner",
  "d8ac8fae-9afc-40e4-a33a-7674a2df0b61": "Refrigerator",
  "ae96a52b-2452-4c1d-913b-1c24ca162adf": "Washing Machine",
  "cd57d1a7-b86a-459f-a184-1138ca75c344": "Microwave",
  "f451c173-3f02-46c9-ba01-f8e978fcfeb3": "Water Purifier",
  "bedfe577-fa22-4e33-839a-32f48678f6ee": "Ceiling Fan",
};

export const DEVICES = {
  testPlan: {
    devID: "Test_Plan",
    sensors: {
      id: "D0", // Test Plan ID
      fileLink: "D1", // File Link
      name: "D2", // Test Plan Name
      purpose: "D3", // Test Purpose
      partName: "D4", // Part Name
      partNumber: "D5", // Part Number
      supplier: "D6", // Supplier Name
      uploadedDate: "D7", // Uploaded Date (epoch ms)
      uploadedBy: "D8", // Uploaded By
      basePart: "D9", // Base Part
      changePoint: "D10", // Change Point
      noOfTests: "D11", // No. of Test
      noOfSamples: "D12", // No. of Sample
      status: "D13", // Status
      planStage: "D14", // Test Plan Current Stage Label
      resultStage: "D15", // Result Plan Current Stage Label
      approvalDateTime: "D16", // Approval Date Time
      allTestsUploadedTime: "D17", // All Tests Uploaded Time
      finalReportTime: "D18", // Final Report Generation time
      stagesJson: "D19", // Stages JSON (ordered stage → approvers)
      operatorEmail: "D20", // Operator Email
      requester: "D21", // Requester
      watchers: "D22", // Watchers
      model: "D23", // Model
      resultWatchers: "D24", // Result Watchers
      planType: "D25", // Plan Type
    },
  },
  testPlanApproval: {
    devID: "Test_Plan_Approval",
    sensors: {
      planId: "D0", // Test Plan ID
      stage: "D1", // Stage Label
      remarks: "D2", // Approver Remarks
      status: "D3", // Approval Status
      approverEmail: "D4", // Approver Email
    },
  },
  testItem: {
    devID: "Test_Item",
    sensors: {
      id: "D0", // Test Item ID
      planId: "D1", // Test Plan ID
      category: "D2", // Category
      testType: "D3", // Test Type
      name: "D4", // Test Item Name
      method: "D5", // Test Method
      standard: "D6", // Standard
      sampleQty: "D7", // Sample Quantity
      status: "D8", // Status
      chamber: "D9", // Chamber
      startTime: "D10", // Start Time
      endTime: "D11", // End Time
      partName: "D12", // Part Name
      supplier: "D13", // Supplier Name
      partNumber: "D14", // Part Number
    },
  },
  resultPlan: {
    devID: "Result_Plan",
    sensors: {
      id: "D0", // Result ID
      planId: "D1", // Test Plan ID
      reportLink: "D2", // Result Report Link
      requestedBy: "D3", // Request By User
      requestedTime: "D4", // Requested Time (epoch ms)
      status: "D5", // Status
      stage: "D6", // Current Stage Label
      approversJson: "D7", // Approvers JSON (ordered stage → approvers)
      requesterEmail: "D8", // Requester Email ID
      partName: "D10", // Part Name
      partNumber: "D11", // Part Number
      supplier: "D12", // Supplier Name
      planName: "D13", // Test Plan Name
    },
  },
  resultPlanApproval: {
    devID: "Result_Plan_Approval",
    sensors: {
      resultId: "D0", // Result ID
      stage: "D1", // Stage Label
      remarks: "D2", // Approver Remarks
      status: "D3", // Approval Status
      approverEmail: "D4", // Approver Email
    },
  },
  resultUpload: {
    devID: "Result_Upload",
    sensors: {
      itemId: "D0", // Test Item ID
      planId: "D1", // Test Plan ID
      itemName: "D2", // Test Item Name
      method: "D3", // Test Method
      standard: "D4", // Standard
      sampleQty: "D5", // Sample Quantity
      // Image N / Remarks N pairs: D6/D7, D8/D9 … D18/D19, then D20/D21 … D24/D25 (F1–F5 sit between D19 and D20)
      images: ["D6", "D8", "D10", "D12", "D14", "D16", "D18", "D20", "D22", "D24"], // Image 1–10 (JSON list of URLs)
      remarks: ["D7", "D9", "D11", "D13", "D15", "D17", "D19", "D21", "D23", "D25"], // Remarks 1–10 (JSON list)
      overallRemarks: "D26", // Overall Remarks
      submissionTime: "D27", // Submission Time
      submissionId: "D28", // Submission ID
      submittedBy: "D29", // Submitted By
      complexData: "D30", // Complex data
    },
  },
  // Machine device (type "Environmental Chamber Test Machine", deviceformat "Format 2").
  // Its test runs are read through ENDPOINTS.testLogs, which returns them as named
  // fields; `logFields` ties each of those to the sensor it records.
  nonChamberTests: {
    devID: "Non_Chamber_Tests",
    sensors: {
      setTemperature: "D0", // Set Temperature
      actualTemperature: "D1", // Actual Temperature
      setHumidity: "D2", // Set Humidity
      actualHumidity: "D3", // Actual Humidity
      upperLimitTemperature: "D8", // Upper limit Temperature
      lowerLimitTemperature: "D9", // Lower limit Temperature
      lowerLimitHumidity: "D11", // Lower limit Humidity
      mode: "D13", // Mode
      alarmCount: "D14", // Count of Alarm
      alarmCode: "D15", // Alarm Code
      downtime: "D19", // Downtime
      runtime: "D20", // Runtime
      product: "D21", // Product
      testType: "D22", // TestType
      partName: "D23", // PartName
      supplierName: "D24", // SupplierName
      partNumber: "D25", // PartNumber
      rndTesting: "D26", // RndTesting
      testName: "D27", // TestName
      sampleQuantityTested: "D28", // SampleQuantityTested
      sampleQuantityDestroyed: "D29", // SampleQuantityDestroyed
      startDateTime: "D30", // StartDateTime
      endDateTime: "D31", // EndDateTime
      plannedDuration: "D32", // Planned Duration (hours)
      status: "D33", // Status
      inspector: "D34", // Inspector
      machineWithoutLog: "D35", // MachinewithoutLog
      // D36–D40: Extra
    },
    logFields: {
      productCategory: "D21",
      testType: "D22",
      partName: "D23",
      supplierName: "D24",
      partNumber: "D25",
      rndTesting: "D26",
      testName: "D27",
      sampleQuantityTested: "D28",
      sampleQuantityDestroyed: "D29",
      startDateTime: "D30",
      endDateTime: "D31",
      plannedDuration: "D32",
      status: "D33",
      inspector: "D34",
      // planId / itemId link the run to Test_Plan D0 and Test_Item D0
    },
  },
} as const;

// Test chambers (machine devices like Non_Chamber_Tests, one run log each), from the devices list
// on the LG server. The *_clone and Dummy_Chamber_* devices are left out.
export const CHAMBERS = [
  { devID: "LGPLC_J1", name: "Chamber 1" },
  { devID: "LGPLC_K1", name: "Chamber 4" },
  { devID: "LGPLC_H1", name: "Chamber 5" },
  { devID: "LGPLC_E1", name: "Chamber 7" },
  { devID: "LGPLC_N1", name: "Chamber 8" },
  { devID: "LGPLC_M1", name: "Chamber 9" },
  { devID: "LGPLC_L1", name: "Chamber 11" },
  { devID: "LGPLC_A1", name: "Chamber 12" },
  { devID: "LGPLC_G1", name: "Chamber B" },
  { devID: "LGPLC_D1", name: "Chamber C" },
  { devID: "LGPLC_B1", name: "Chamber D" },
  { devID: "LGPLC_C1", name: "Chamber F" },
] as const;

// Every device whose run log is read through ENDPOINTS.testLogs.
export const TEST_LOG_DEVICES: readonly { devID: string; name: string }[] = [
  { devID: DEVICES.nonChamberTests.devID, name: "Non-chamber" },
  ...CHAMBERS,
];

export const TABLE_DEVICES = [
  DEVICES.testPlan,
  DEVICES.testPlanApproval,
  DEVICES.testItem,
  DEVICES.resultPlan,
  DEVICES.resultPlanApproval,
  DEVICES.resultUpload,
] as const;
