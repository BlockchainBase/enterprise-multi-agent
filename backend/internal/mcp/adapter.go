package mcp

import (
	"encoding/json"
	"fmt"
	"math/rand"
	"time"
)

// ==================== MCP Client Interface ====================

// MCPClient MCP接口客户端接口
type MCPClient interface {
	GetName() string
	GetEndpoint() string
	Call(method string, params map[string]interface{}) (interface{}, error)
	IsMock() bool
}

// BaseMCP 基础MCP结构
type BaseMCP struct {
	Name      string                 `json:"name"`
	Endpoint  string                 `json:"endpoint"`
	IsMock    bool                   `json:"is_mock"`
	AuthConfig map[string]interface{} `json:"auth_config"`
	Params    map[string]interface{} `json:"params"`
}

// ==================== Mock Data Types ====================

// MockPatient 患者信息Mock
type MockPatient struct {
	PatientID    string   `json:"patient_id"`
	Name         string   `json:"name"`
	Gender       string   `json:"gender"`
	BirthDate    string   `json:"birth_date"`
	Age          int      `json:"age"`
	IDNumber     string   `json:"id_number"`
	Phone        string   `json:"phone"`
	Address      string   `json:"address"`
	MedicalInsuranceID string `json:"medical_insurance_id"`
	Allergies    []string `json:"allergies"`
	EmergencyContact string `json:"emergency_contact"`
}

// MockLabResult 检验结果Mock
type MockLabResult struct {
	LabNo       string        `json:"lab_no"`
	PatientID   string        `json:"patient_id"`
	TestType    string        `json:"test_type"`
	TestItems   []MockLabItem `json:"test_items"`
	ReportTime  string        `json:"report_time"`
	Status      string        `json:"status"`
	Doctor      string        `json:"doctor"`
}

// MockLabItem 检验项目
type MockLabItem struct {
	ItemCode      string  `json:"item_code"`
	ItemName      string  `json:"item_name"`
	Result        string  `json:"result"`
	Unit          string  `json:"unit"`
	ReferenceRange string `json:"reference_range"`
	Flag          string  `json:"flag"` // N正常, H高, L低
}

// MockMedicalRecord 病历Mock
type MockMedicalRecord struct {
	RecordID     string      `json:"record_id"`
	PatientID    string      `json:"patient_id"`
	VisitType    string      `json:"visit_type"` // 门诊/住院
	VisitID      string      `json:"visit_id"`
	ChiefComplaint string    `json:"chief_complaint"`
	Diagnosis    string      `json:"diagnosis"`
	Prescription string      `json:"prescription"`
	Doctor       string      `json:"doctor"`
	CreateTime   string      `json:"create_time"`
}

// MockPrescription 处方Mock
type MockPrescription struct {
	RxNo        string           `json:"rx_no"`
	PatientID   string           `json:"patient_id"`
	Doctor      string           `json:"doctor"`
	Diagnosis   string           `json:"diagnosis"`
	Items       []MockDrugItem   `json:"items"`
	TotalAmount float64          `json:"total_amount"`
	CreateTime  string           `json:"create_time"`
	Status      string           `json:"status"`
}

// MockDrugItem 药品项目
type MockDrugItem struct {
	DrugCode   string  `json:"drug_code"`
	DrugName   string  `json:"drug_name"`
	Specification string `json:"specification"`
	Dosage     string  `json:"dosage"`
	Frequency  string  `json:"frequency"`
	Quantity   int     `json:"quantity"`
	Price      float64 `json:"price"`
}

// MockDrug 药品信息
type MockDrug struct {
	DrugCode      string  `json:"drug_code"`
	DrugName      string  `json:"drug_name"`
	Specification string  `json:"specification"`
	Unit          string  `json:"unit"`
	Price         float64 `json:"price"`
	Stock         int     `json:"stock"`
	Category      string  `json:"category"`
	Manufacturer  string  `json:"manufacturer"`
}

// MockAppointment 预约挂号
type MockAppointment struct {
	AppointmentID string `json:"appointment_id"`
	PatientID     string `json:"patient_id"`
	DeptName      string `json:"dept_name"`
	DoctorName    string `json:"doctor_name"`
	ScheduleDate  string `json:"schedule_date"`
	ScheduleTime  string `json:"schedule_time"`
	Status        string `json:"status"` // 已预约/已报到/已完成/已取消
}

// MockBilling 费用结算
type MockBilling struct {
	BillID       string         `json:"bill_id"`
	PatientID    string         `json:"patient_id"`
	VisitID      string         `json:"visit_id"`
	Items        []MockBillItem `json:"items"`
	TotalAmount  float64        `json:"total_amount"`
	InsuranceCoverage float64   `json:"insurance_coverage"`
	SelfPay      float64        `json:"self_pay"`
	Status       string         `json:"status"`
}

// MockBillItem 费用项目
type MockBillItem struct {
	ItemCode   string  `json:"item_code"`
	ItemName   string  `json:"item_name"`
	Quantity   int     `json:"quantity"`
	UnitPrice  float64 `json:"unit_price"`
	Amount     float64 `json:"amount"`
	Category   string  `json:"category"`
}

// MockPACSImage PACS影像
type MockPACSImage struct {
	StudyUID    string `json:"study_uid"`
	PatientID   string `json:"patient_id"`
	Modality    string `json:"modality"` // CT/MRI/XR/US
	BodyPart    string `json:"body_part"`
	StudyDate   string `json:"study_date"`
	Description string `json:"description"`
	ImageCount  int    `json:"image_count"`
}

// MockNursingRecord 护理记录
type MockNursingRecord struct {
	RecordID    string             `json:"record_id"`
	PatientID   string             `json:"patient_id"`
	VisitID     string             `json:"visit_id"`
	NurseName   string             `json:"nurse_name"`
	VitalSigns  MockVitalSigns     `json:"vital_signs"`
	Assessment  string             `json:"assessment"`
	Interventions []string         `json:"interventions"`
	CreateTime  string             `json:"create_time"`
}

// MockVitalSigns 生命体征
type MockVitalSigns struct {
	BP         string `json:"bp"`         // 血压
	HR         int    `json:"hr"`         // 心率
	RR         int    `json:"rr"`         // 呼吸
	Temp       string `json:"temp"`       // 体温
	SpO2       int    `json:"spo2"`       // 血氧
}

// ==================== Mock Data Generator ====================

var (
	// 患者姓名池
	patientNames = []string{"张三", "李四", "王五", "赵六", "孙七", "周八", "吴九", "郑十", 
		"钱一", "陈二", "刘三", "杨四", "黄五", "林六", "徐七", "马八", "朱九", "胡十"}
	
	// 科室列表
	departments = []string{"内科", "外科", "妇产科", "儿科", "检验科", "影像科", "药剂科", "护理部"}
	
	// 医生列表
	doctors = []string{"王医生", "李医生", "张医生", "刘医生", "陈医生", "杨医生", "赵医生", "黄医生"}
	
	// 药品列表
	drugs = []MockDrug{
		{DrugCode: "D001", DrugName: "阿莫西林胶囊", Specification: "0.5g*24粒", Unit: "盒", Price: 15.80, Stock: 500, Category: "抗感染药", Manufacturer: "某制药"},
		{DrugCode: "D002", DrugName: "布洛芬缓释胶囊", Specification: "0.3g*20粒", Unit: "盒", Price: 12.50, Stock: 800, Category: "解热镇痛药", Manufacturer: "某制药"},
		{DrugCode: "D003", DrugName: "氨氯地平片", Specification: "5mg*28片", Unit: "盒", Price: 25.60, Stock: 300, Category: "心血管药", Manufacturer: "某制药"},
		{DrugCode: "D004", DrugName: "二甲双胍片", Specification: "0.5g*60片", Unit: "盒", Price: 8.90, Stock: 600, Category: "降糖药", Manufacturer: "某制药"},
		{DrugCode: "D005", DrugName: "奥美拉唑肠溶胶囊", Specification: "20mg*14粒", Unit: "盒", Price: 18.30, Stock: 400, Category: "消化系统药", Manufacturer: "某制药"},
	}
	
	// 检验项目参考值
	labRefRanges = map[string]struct {
		Min  float64
		Max  float64
		Unit string
	}{
		"WBC": {4.0, 10.0, "10^9/L"},
		"RBC": {3.5, 5.5, "10^12/L"},
		"HGB": {120, 160, "g/L"},
		"PLT": {100, 300, "10^9/L"},
		"ALT": {0, 40, "U/L"},
		"AST": {0, 40, "U/L"},
		"CRE": {44, 133, "μmol/L"},
		"BUN": {2.9, 8.2, "mmol/L"},
		"GLU": {3.9, 6.1, "mmol/L"},
		"TG":  {0.4, 1.7, "mmol/L"},
		"TC":  {3.1, 5.7, "mmol/L"},
	}
)

// GenerateMockPatient 生成模拟患者数据
func GenerateMockPatient(patientID string) *MockPatient {
	r := rand.New(rand.NewSource(time.Now().UnixNano()))
	name := patientNames[r.Intn(len(patientNames))]
	genders := []string{"M", "F"}
	gender := genders[r.Intn(len(genders))]
	
	age := 20 + r.Intn(60)
	birthYear := 2025 - age
	
	return &MockPatient{
		PatientID:       patientID,
		Name:            name,
		Gender:          gender,
		BirthDate:       fmt.Sprintf("%d-%02d-%02d", birthYear, r.Intn(12)+1, r.Intn(28)+1),
		Age:             age,
		IDNumber:        fmt.Sprintf("310***********%04d", r.Intn(10000)),
		Phone:           fmt.Sprintf("138****%04d", r.Intn(10000)),
		Address:         "上海市静安区***路**号",
		MedicalInsuranceID: fmt.Sprintf("310***%08d", r.Intn(100000000)),
		Allergies:       []string{"无"},
		EmergencyContact: "138****5678",
	}
}

// GenerateMockLabResult 生成模拟检验结果
func GenerateMockLabResult(patientID, testType string) *MockLabResult {
	r := rand.New(rand.NewSource(time.Now().UnixNano()))
	labNo := fmt.Sprintf("L%d%06d", time.Now().Year(), r.Intn(1000000))
	
	items := []MockLabItem{}
	
	switch testType {
	case "blood_routine": // 血常规
		items = []MockLabItem{
			generateLabItem("WBC", r, 4.0, 10.0, "10^9/L"),
			generateLabItem("RBC", r, 3.5, 5.5, "10^12/L"),
			generateLabItem("HGB", r, 120, 160, "g/L"),
			generateLabItem("PLT", r, 100, 300, "10^9/L"),
		}
	case "biochemistry": // 生化
		items = []MockLabItem{
			generateLabItem("ALT", r, 0, 40, "U/L"),
			generateLabItem("AST", r, 0, 40, "U/L"),
			generateLabItem("CRE", r, 44, 133, "μmol/L"),
			generateLabItem("BUN", r, 2.9, 8.2, "mmol/L"),
			generateLabItem("GLU", r, 3.9, 6.1, "mmol/L"),
			generateLabItem("TG", r, 0.4, 1.7, "mmol/L"),
			generateLabItem("TC", r, 3.1, 5.7, "mmol/L"),
		}
	default: // 常规
		items = []MockLabItem{
			generateLabItem("WBC", r, 4.0, 10.0, "10^9/L"),
			generateLabItem("RBC", r, 3.5, 5.5, "10^12/L"),
		}
	}
	
	return &MockLabResult{
		LabNo:      labNo,
		PatientID:  patientID,
		TestType:   testType,
		TestItems:  items,
		ReportTime: time.Now().Format("2006-01-02T15:04:05Z"),
		Status:     "FINAL",
		Doctor:     doctors[r.Intn(len(doctors))],
	}
}

func generateLabItem(code string, r *rand.Rand, min, max float64, unit string) MockLabItem {
	ref, ok := labRefRanges[code]
	if ok {
		min = ref.Min
		max = ref.Max
		unit = ref.Unit
	}
	
	value := min + r.Float64()*(max-min)
	flag := "N"
	if value > max {
		flag = "H"
	} else if value < min {
		flag = "L"
	}
	
	return MockLabItem{
		ItemCode:      code,
		ItemName:      code, // 简化，实际应映射为中文名
		Result:        fmt.Sprintf("%.2f", value),
		Unit:          unit,
		ReferenceRange: fmt.Sprintf("%.1f-%.1f", min, max),
		Flag:          flag,
	}
}

// GenerateMockMedicalRecord 生成模拟病历
func GenerateMockMedicalRecord(patientID, visitType string) *MockMedicalRecord {
	r := rand.New(rand.NewSource(time.Now().UnixNano()))
	
	diagnoses := []string{"上呼吸道感染", "高血压病", "2型糖尿病", "冠心病", "支气管肺炎", "急性胃肠炎"}
	chiefComplaints := []string{"发热伴咳嗽3天", "头晕伴乏力1周", "胸闷气促2天", "腹痛腹泻1天", "体检发现血压升高"}
	
	return &MockMedicalRecord{
		RecordID:       fmt.Sprintf("MR%d%06d", time.Now().Year(), r.Intn(1000000)),
		PatientID:      patientID,
		VisitType:      visitType,
		VisitID:        fmt.Sprintf("V%d%08d", time.Now().Year(), r.Intn(100000000)),
		ChiefComplaint: chiefComplaints[r.Intn(len(chiefComplaints))],
		Diagnosis:      diagnoses[r.Intn(len(diagnoses))],
		Doctor:         doctors[r.Intn(len(doctors))],
		CreateTime:     time.Now().Format("2006-01-02T15:04:05Z"),
	}
}

// GenerateMockPrescription 生成模拟处方
func GenerateMockPrescription(patientID string) *MockPrescription {
	r := rand.New(rand.NewSource(time.Now().UnixNano()))
	
	selectedDrugs := make([]MockDrugItem, 0, 3)
	total := 0.0
	
	for i := 0; i < r.Intn(3)+1; i++ {
		drug := drugs[r.Intn(len(drugs))]
		qty := r.Intn(3) + 1
		amount := drug.Price * float64(qty)
		selectedDrugs = append(selectedDrugs, MockDrugItem{
			DrugCode:   drug.DrugCode,
			DrugName:   drug.DrugName,
			Specification: drug.Specification,
			Dosage:     "口服",
			Frequency:  "每日3次",
			Quantity:   qty,
			Price:      drug.Price,
		})
		total += amount
	}
	
	return &MockPrescription{
		RxNo:        fmt.Sprintf("RX%d%06d", time.Now().Year(), r.Intn(1000000)),
		PatientID:   patientID,
		Doctor:      doctors[r.Intn(len(doctors))],
		Diagnosis:   "待诊断",
		Items:       selectedDrugs,
		TotalAmount: total,
		CreateTime:  time.Now().Format("2006-01-02T15:04:05Z"),
		Status:      "已审核",
	}
}

// GenerateMockDrugInfo 生成模拟药品信息
func GenerateMockDrugInfo(drugCode string) *MockDrug {
	for _, drug := range drugs {
		if drug.DrugCode == drugCode {
			return &drug
		}
	}
	// 默认返回第一个
	d := drugs[0]
	return &d
}

// GenerateMockAppointment 生成模拟预约
func GenerateMockAppointment(patientID string) *MockAppointment {
	r := rand.New(rand.NewSource(time.Now().UnixNano()))
	
	return &MockAppointment{
		AppointmentID: fmt.Sprintf("APT%d%06d", time.Now().Year(), r.Intn(1000000)),
		PatientID:     patientID,
		DeptName:      departments[r.Intn(len(departments))],
		DoctorName:    doctors[r.Intn(len(doctors))],
		ScheduleDate:  time.Now().AddDate(0, 0, r.Intn(7)+1).Format("2006-01-02"),
		ScheduleTime:  []string{"08:00", "09:00", "10:00", "14:00", "15:00"}[r.Intn(5)],
		Status:        "已预约",
	}
}

// GenerateMockBilling 生成模拟费用
func GenerateMockBilling(patientID, visitID string) *MockBilling {
	r := rand.New(rand.NewSource(time.Now().UnixNano()))
	
	items := []MockBillItem{
		{"C001", "挂号费", 1, 15.00, 15.00, "诊疗费"},
		{"C002", "诊查费", 1, 10.00, 10.00, "诊疗费"},
		{"L001", "血常规", 1, 25.00, 25.00, "检验费"},
		{"L002", "生化全套", 1, 120.00, 120.00, "检验费"},
		{"M001", "胸部CT", 1, 280.00, 280.00, "检查费"},
	}
	
	total := 0.0
	for _, item := range items {
		total += item.Amount
	}
	
	insurance := total * 0.7 // 70%报销
	
	return &MockBilling{
		BillID:            fmt.Sprintf("BILL%d%08d", time.Now().Year(), r.Intn(100000000)),
		PatientID:         patientID,
		VisitID:           visitID,
		Items:             items,
		TotalAmount:       total,
		InsuranceCoverage: insurance,
		SelfPay:           total - insurance,
		Status:            "待结算",
	}
}

// GenerateMockPACSImage 生成模拟影像
func GenerateMockPACSImage(patientID string) *MockPACSImage {
	r := rand.New(rand.NewSource(time.Now().UnixNano()))
	
	modalities := []string{"CT", "MRI", "XR", "US"}
	bodyParts := []string{"胸部", "腹部", "头颅", "腰椎", "膝关节"}
	descriptions := []string{"常规检查", "增强扫描", "平扫", "血管成像"}
	
	return &MockPACSImage{
		StudyUID:    fmt.Sprintf("1.2.3.4.5.%d.%d", time.Now().Year(), r.Intn(10000000)),
		PatientID:   patientID,
		Modality:    modalities[r.Intn(len(modalities))],
		BodyPart:    bodyParts[r.Intn(len(bodyParts))],
		StudyDate:   time.Now().Format("2006-01-02"),
		Description: descriptions[r.Intn(len(descriptions))],
		ImageCount:  r.Intn(200) + 50,
	}
}

// GenerateMockNursingRecord 生成模拟护理记录
func GenerateMockNursingRecord(patientID string) *MockNursingRecord {
	r := rand.New(rand.NewSource(time.Now().UnixNano()))
	
	return &MockNursingRecord{
		RecordID:   fmt.Sprintf("NR%d%06d", time.Now().Year(), r.Intn(1000000)),
		PatientID:  patientID,
		VisitID:    fmt.Sprintf("V%d%08d", time.Now().Year(), r.Intn(100000000)),
		NurseName:  []string{"护士A", "护士B", "护士C"}[r.Intn(3)],
		VitalSigns: MockVitalSigns{
			BP:   fmt.Sprintf("%d/%d", 100+r.Intn(40), 60+r.Intn(20)),
			HR:   60 + r.Intn(40),
			RR:   16 + r.Intn(8),
			Temp: fmt.Sprintf("%.1f", 36.5+float64(r.Intn(10))/10),
			SpO2: 95 + r.Intn(5),
		},
		Assessment:  "患者神志清，精神可，生命体征平稳",
		Interventions: []string{"测量生命体征", "执行医嘱", "健康宣教"},
		CreateTime:  time.Now().Format("2006-01-02T15:04:05Z"),
	}
}

// ==================== MCP Adapter Implementations ====================

// WeiningMCP 卫宁健康MCP适配器（Mock模式）
type WeiningMCP struct {
	BaseMCP
}

// NewWeiningMCP 创建卫宁MCP
func NewWeiningMCP() *WeiningMCP {
	return &WeiningMCP{
		BaseMCP: BaseMCP{
			Name:      "卫宁健康HIS",
			Endpoint:  "https://mock.his.weining.com/api/v1",
			IsMock:    true,
			AuthConfig: map[string]interface{}{
				"type": "oauth2",
				"mock": true,
			},
			Params: map[string]interface{}{
				"hospital_id": "H001",
			},
		},
	}
}

func (m *WeiningMCP) GetName() string { return m.Name }
func (m *WeiningMCP) GetEndpoint() string { return m.Endpoint }
func (m *WeiningMCP) IsMock() bool { return m.BaseMCP.IsMock }

func (m *WeiningMCP) Call(method string, params map[string]interface{}) (interface{}, error) {
	patientID, _ := params["patient_id"].(string)
	if patientID == "" {
		patientID = "P001"
	}
	
	switch method {
	case "patient.get":
		return GenerateMockPatient(patientID), nil
	case "lab_result.query":
		testType, _ := params["test_type"].(string)
		if testType == "" {
			testType = "blood_routine"
		}
		return GenerateMockLabResult(patientID, testType), nil
	case "medical_record.get":
		visitType, _ := params["visit_type"].(string)
		return GenerateMockMedicalRecord(patientID, visitType), nil
	case "prescription.get":
		return GenerateMockPrescription(patientID), nil
	case "drug.get":
		drugCode, _ := params["drug_code"].(string)
		return GenerateMockDrugInfo(drugCode), nil
	case "appointment.get":
		return GenerateMockAppointment(patientID), nil
	case "billing.get":
		visitID, _ := params["visit_id"].(string)
		return GenerateMockBilling(patientID, visitID), nil
	default:
		return nil, fmt.Errorf("未知方法: %s", method)
	}
}

// LabMCP 检验科MCP
type LabMCP struct {
	BaseMCP
}

func NewLabMCP() *LabMCP {
	return &LabMCP{
		BaseMCP: BaseMCP{
			Name:      "LIS检验系统",
			Endpoint:  "https://mock.lis.hospital.com/api/v1",
			IsMock:    true,
			AuthConfig: map[string]interface{}{"type": "mock"},
		},
	}
}

func (m *LabMCP) GetName() string { return m.Name }
func (m *LabMCP) GetEndpoint() string { return m.Endpoint }
func (m *LabMCP) IsMock() bool { return m.BaseMCP.IsMock }

func (m *LabMCP) Call(method string, params map[string]interface{}) (interface{}, error) {
	patientID, _ := params["patient_id"].(string)
	if patientID == "" {
		patientID = "P001"
	}
	testType, _ := params["test_type"].(string)
	if testType == "" {
		testType = "blood_routine"
	}
	
	switch method {
	case "lab_result.query":
		return GenerateMockLabResult(patientID, testType), nil
	default:
		return nil, fmt.Errorf("未知方法: %s", method)
	}
}

// PACSImageMCP PACS影像MCP
type PACSImageMCP struct {
	BaseMCP
}

func NewPACSImageMCP() *PACSImageMCP {
	return &PACSImageMCP{
		BaseMCP: BaseMCP{
			Name:      "PACS医学影像系统",
			Endpoint:  "https://mock.pacs.hospital.com/dicom",
			IsMock:    true,
			AuthConfig: map[string]interface{}{"type": "mock"},
		},
	}
}

func (m *PACSImageMCP) GetName() string { return m.Name }
func (m *PACSImageMCP) GetEndpoint() string { return m.Endpoint }
func (m *PACSImageMCP) IsMock() bool { return m.BaseMCP.IsMock }

func (m *PACSImageMCP) Call(method string, params map[string]interface{}) (interface{}, error) {
	patientID, _ := params["patient_id"].(string)
	if patientID == "" {
		patientID = "P001"
	}
	
	switch method {
	case "image.query":
		return GenerateMockPACSImage(patientID), nil
	default:
		return nil, fmt.Errorf("未知方法: %s", method)
	}
}

// LLMClientMCP LLM客户端MCP
type LLMClientMCP struct {
	BaseMCP
	Model string
}

func NewLLMClientMCP(model string) *LLMClientMCP {
	return &LLMClientMCP{
		BaseMCP: BaseMCP{
			Name:      "LLM大模型",
			Endpoint:  "https://mock.llm.api.com/v1",
			IsMock:    true,
			AuthConfig: map[string]interface{}{"type": "mock"},
		},
		Model: model,
	}
}

func (m *LLMClientMCP) GetName() string { return m.Name }
func (m *LLMClientMCP) GetEndpoint() string { return m.Endpoint }
func (m *LLMClientMCP) IsMock() bool { return m.BaseMCP.IsMock }

func (m *LLMClientMCP) Call(method string, params map[string]interface{}) (interface{}, error) {
	prompt, _ := params["prompt"].(string)
	
	switch method {
	case "chat.complete":
		// 生成模拟的LLM响应
		response := map[string]interface{}{
			"model":      m.Model,
			"prompt":     prompt,
			"response":   generateMockLLMResponse(prompt),
			"tokens":     len(prompt) / 4,
			"mock":       true,
		}
		return response, nil
	default:
		return nil, fmt.Errorf("未知方法: %s", method)
	}
}

func generateMockLLMResponse(prompt string) string {
	// 根据prompt内容生成合理的模拟响应
	if contains(prompt, "检验") || contains(prompt, "指标") {
		return "根据检验结果分析：该患者血常规检查显示白细胞计数正常，红细胞计数略偏低，血红蛋白在正常范围内。血小板计数正常。总体来看，造血系统功能基本正常，建议定期复查血常规观察变化。"
	}
	if contains(prompt, "诊断") || contains(prompt, "建议") {
		return "根据患者主诉和检查结果，初步诊断考虑为：1. 上呼吸道感染；2. 建议完善血常规、胸片检查；3. 给予对症治疗，一周后复诊。注意休息，多饮水，如有发热加重需及时就诊。"
	}
	if contains(prompt, "用药") || contains(prompt, "处方") {
		return "处方建议：1. 布洛芬缓释胶囊 0.3g 口服 必要时使用；2. 复方氨酚烷胺片 1片 口服 每日3次；3. 多喝温水，注意休息；4. 如症状无改善或加重，请及时就医。"
	}
	if contains(prompt, "影像") || contains(prompt, "CT") || contains(prompt, "MRI") {
		return "影像学分析：该患者胸部CT扫描显示双肺纹理清晰，未见明显浸润性病灶。心脏大小正常。纵隔未见明显肿大淋巴结。建议：影像学表现大致正常，请结合临床症状综合判断。"
	}
	
	// 默认响应
	return "感谢您的咨询。根据您提供的信息，我已经进行了分析。如需更详细的医疗建议，请咨询主诊医生。健康问题需要专业医师面诊后给出准确诊断和治疗方案。"
}

func contains(s, substr string) bool {
	return len(s) >= len(substr) && (s == substr || len(s) > 0 && (s[:len(substr)] == substr || 
		contains(s[1:], substr)))
}

// ==================== MCP Registry ====================

// Registry MCP注册中心
type Registry struct {
	clients map[string]MCPClient
}

var globalRegistry *Registry

// GetRegistry 获取全局MCP注册中心
func GetRegistry() *Registry {
	if globalRegistry == nil {
		globalRegistry = &Registry{
			clients: make(map[string]MCPClient),
		}
		// 注册默认MCP
		globalRegistry.Register("weining", NewWeiningMCP())
		globalRegistry.Register("lis", NewLabMCP())
		globalRegistry.Register("pacs", NewPACSImageMCP())
		globalRegistry.Register("llm_qianwen", NewLLMClientMCP("qwen-max"))
		globalRegistry.Register("llm_duobao", NewLLMClientMCP("ernie-4"))
	}
	return globalRegistry
}

func (r *Registry) Register(name string, client MCPClient) {
	r.clients[name] = client
}

func (r *Registry) Get(name string) MCPClient {
	return r.clients[name]
}

func (r *Registry) List() map[string]MCPClient {
	return r.clients
}

// CallMCP 统一调用MCP
func CallMCP(mcpName, method string, params map[string]interface{}) (interface{}, error) {
	registry := GetRegistry()
	client := registry.Get(mcpName)
	if client == nil {
		return nil, fmt.Errorf("MCP客户端未找到: %s", mcpName)
	}
	return client.Call(method, params)
}

// ==================== JSON Helpers ====================

// ToJSON 转换为JSON字符串
func ToJSON(v interface{}) string {
	b, _ := json.MarshalIndent(v, "", "  ")
	return string(b)
}