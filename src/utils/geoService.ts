import { LocationSuggestion, RouteOption, TollPlaza, VehicleCategoryId } from '../types';
import { ALL_DIRECTORY_PLAZAS } from '../data/allPlazas';
import { PRESET_ROUTES, CITIES_LIST } from '../data/routesData';
import { calculateHaversineDistance } from './calculator';
import { decodeGooglePolyline } from './googlePolyline';

// Offline fallback database of popular cities, towns, tehsils, industrial nodes, and highway junctions
export const CURATED_INDIAN_PLACES: LocationSuggestion[] = [
  ...CITIES_LIST.map((c) => ({
    name: c.name,
    hindiName: c.hindiName,
    state: c.state,
    type: 'city' as const,
    coords: c.coords,
  })),
  // Popular peri-urban towns, tehsils, industrial hubs, and highway villages across India
  { name: 'Gurugram', hindiName: 'गुरुग्राम', state: 'Haryana', type: 'city', coords: [28.4595, 77.0266] },
  { name: 'Noida', hindiName: 'नोएडा', state: 'Uttar Pradesh', type: 'city', coords: [28.5355, 77.391] },
  { name: 'Greater Noida', hindiName: 'ग्रेटर नोएडा', state: 'Uttar Pradesh', district: 'Gautam Buddha Nagar', type: 'city', coords: [28.4744, 77.504] },
  { name: 'Faridabad', hindiName: 'फरीदाबाद', state: 'Haryana', type: 'city', coords: [28.4089, 77.3178] },
  { name: 'Ghaziabad', hindiName: 'गाजियाबाद', state: 'Uttar Pradesh', type: 'city', coords: [28.6692, 77.4538] },
  { name: 'Meerut', hindiName: 'मेरठ', state: 'Uttar Pradesh', type: 'city', coords: [28.9845, 77.7064] },
  { name: 'Mathura', hindiName: 'मथुरा', state: 'Uttar Pradesh', type: 'city', coords: [27.4924, 77.6737] },
  { name: 'Vrindavan', hindiName: 'वृंदावन', state: 'Uttar Pradesh', district: 'Mathura', type: 'town', coords: [27.5806, 77.7006] },
  { name: 'Barsana', hindiName: 'बरसाना', state: 'Uttar Pradesh', district: 'Mathura', type: 'town', coords: [27.6492, 77.375] },
  { name: 'Goverdhan', hindiName: 'गोवर्धन', state: 'Uttar Pradesh', district: 'Mathura', type: 'town', coords: [27.498, 77.4678] },
  { name: 'Chhata', hindiName: 'छाता', state: 'Uttar Pradesh', district: 'Mathura', type: 'town', coords: [27.72, 77.5] },
  { name: 'Aligarh', hindiName: 'अलीगढ़', state: 'Uttar Pradesh', type: 'city', coords: [27.8974, 78.088] },
  { name: 'Hathras', hindiName: 'हाथरस', state: 'Uttar Pradesh', type: 'city', coords: [27.5968, 78.0519] },
  { name: 'Sasni', hindiName: 'सासनी', state: 'Uttar Pradesh', district: 'Hathras', type: 'town', coords: [27.7065, 78.081] },
  { name: 'Bareilly', hindiName: 'बरेली', state: 'Uttar Pradesh', type: 'city', coords: [28.367, 79.4304] },
  { name: 'Moradabad', hindiName: 'मुरादाबाद', state: 'Uttar Pradesh', type: 'city', coords: [28.8386, 78.7733] },
  { name: 'Hapur', hindiName: 'हापुड़', state: 'Uttar Pradesh', type: 'city', coords: [28.7306, 77.7759] },
  { name: 'Pilkhuwa', hindiName: 'पिलखुवा', state: 'Uttar Pradesh', district: 'Hapur', type: 'town', coords: [28.7118, 77.6534] },
  { name: 'Modinagar', hindiName: 'मोदीनगर', state: 'Uttar Pradesh', district: 'Ghaziabad', type: 'town', coords: [28.833, 77.58] },
  { name: 'Muradnagar', hindiName: 'मुरादनगर', state: 'Uttar Pradesh', district: 'Ghaziabad', type: 'town', coords: [28.78, 77.5] },
  { name: 'Jewar', hindiName: 'जेवर', state: 'Uttar Pradesh', district: 'Gautam Buddha Nagar', type: 'town', coords: [28.1257, 77.5557] },
  { name: 'Bulandshahr', hindiName: 'बुलंदशहर', state: 'Uttar Pradesh', type: 'city', coords: [28.4069, 77.8498] },
  { name: 'Khurja', hindiName: 'खुरजा', state: 'Uttar Pradesh', district: 'Bulandshahr', type: 'city', coords: [28.256, 77.857] },
  { name: 'Dharuhera', hindiName: 'धारूहेड़ा', state: 'Haryana', district: 'Rewari', type: 'town', coords: [28.2056, 76.7924] },
  { name: 'Manesar', hindiName: 'मानेसर', state: 'Haryana', district: 'Gurugram', type: 'town', coords: [28.3547, 76.9378] },
  { name: 'Bawal', hindiName: 'बावल', state: 'Haryana', district: 'Rewari', type: 'town', coords: [28.0833, 76.5833] },
  { name: 'Bilaspur (Haryana)', hindiName: 'बिलासपुर', state: 'Haryana', district: 'Gurugram', type: 'village', coords: [28.3093, 76.8775] },
  { name: 'Pataudi', hindiName: 'पटौदी', state: 'Haryana', district: 'Gurugram', type: 'town', coords: [28.3242, 76.7847] },
  { name: 'Sohna', hindiName: 'सोहना', state: 'Haryana', district: 'Gurugram', type: 'town', coords: [28.2483, 77.067] },
  { name: 'Tauru', hindiName: 'तावडू', state: 'Haryana', district: 'Nuh', type: 'town', coords: [28.213, 76.95] },
  { name: 'Nuh', hindiName: 'नूंह', state: 'Haryana', type: 'town', coords: [28.107, 77.01] },
  { name: 'Rewari', hindiName: 'रेवाड़ी', state: 'Haryana', type: 'city', coords: [28.1833, 76.6167] },
  { name: 'Bhiwadi', hindiName: 'भिवाड़ी', state: 'Rajasthan', district: 'Alwar', type: 'city', coords: [28.21, 76.86] },
  { name: 'Tijara', hindiName: 'तिजारा', state: 'Rajasthan', district: 'Khairthal-Tijara', type: 'town', coords: [27.93, 76.85] },
  { name: 'Behror', hindiName: 'बहरोड़', state: 'Rajasthan', district: 'Kotputli-Behror', type: 'town', coords: [27.8887, 76.2829] },
  { name: 'Neemrana', hindiName: 'नीमराना', state: 'Rajasthan', district: 'Kotputli-Behror', type: 'town', coords: [27.9889, 76.3883] },
  { name: 'Shahjahanpur (RJ)', hindiName: 'शाहजहांपुर', state: 'Rajasthan', district: 'Kotputli-Behror', type: 'town', coords: [28.03, 76.43] },
  { name: 'Kotputli', hindiName: 'कोटपूतली', state: 'Rajasthan', type: 'town', coords: [27.7032, 76.2023] },
  { name: 'Paota', hindiName: 'पावटा', state: 'Rajasthan', district: 'Kotputli-Behror', type: 'town', coords: [27.568, 76.082] },
  { name: 'Shahpura (Jaipur)', hindiName: 'शाहपुरा', state: 'Rajasthan', district: 'Jaipur Rural', type: 'town', coords: [27.387, 75.958] },
  { name: 'Manoharpur', hindiName: 'मनोहरपुर', state: 'Rajasthan', district: 'Jaipur Rural', type: 'village', coords: [27.301, 75.952] },
  { name: 'Achrol', hindiName: 'अचरोल', state: 'Rajasthan', district: 'Jaipur Rural', type: 'village', coords: [27.142, 75.922] },
  { name: 'Amer', hindiName: 'आमेर', state: 'Rajasthan', district: 'Jaipur', type: 'town', coords: [26.9855, 75.8513] },
  { name: 'Chomu', hindiName: 'चौमूँ', state: 'Rajasthan', district: 'Jaipur Rural', type: 'town', coords: [27.1727, 75.7204] },
  { name: 'Bagru', hindiName: 'बगरू', state: 'Rajasthan', district: 'Jaipur Rural', type: 'town', coords: [26.8088, 75.5423] },
  { name: 'Bassi', hindiName: 'बस्सी', state: 'Rajasthan', district: 'Jaipur Rural', type: 'town', coords: [26.833, 76.042] },
  { name: 'Dudu', hindiName: 'दूदू', state: 'Rajasthan', district: 'Dudu', type: 'town', coords: [26.683, 75.233] },
  { name: 'Phulera', hindiName: 'फुलेरा', state: 'Rajasthan', district: 'Jaipur Rural', type: 'town', coords: [26.871, 75.241] },
  { name: 'Sambhar Lake', hindiName: 'सांभर लेक', state: 'Rajasthan', district: 'Jaipur Rural', type: 'town', coords: [26.91, 75.19] },
  { name: 'Dausa', hindiName: 'दौसा', state: 'Rajasthan', type: 'city', coords: [26.8924, 76.3377] },
  { name: 'Sikandra', hindiName: 'सिकंदरा', state: 'Rajasthan', district: 'Dausa', type: 'town', coords: [26.945, 76.58] },
  { name: 'Mahwa', hindiName: 'महुवा', state: 'Rajasthan', district: 'Dausa', type: 'town', coords: [27.05, 76.93] },
  { name: 'Bandikui', hindiName: 'बांदीकुई', state: 'Rajasthan', district: 'Dausa', type: 'town', coords: [27.05, 76.57] },
  { name: 'Lalsot', hindiName: 'लालसोट', state: 'Rajasthan', district: 'Dausa', type: 'town', coords: [26.56, 76.33] },
  { name: 'Tonk', hindiName: 'टोंक', state: 'Rajasthan', type: 'city', coords: [26.1667, 75.7833] },
  { name: 'Niwai', hindiName: 'निवाई', state: 'Rajasthan', district: 'Tonk', type: 'town', coords: [26.357, 75.928] },
  { name: 'Deoli', hindiName: 'देवली', state: 'Rajasthan', district: 'Tonk', type: 'town', coords: [25.75, 75.38] },
  { name: 'Bundi', hindiName: 'बूंदी', state: 'Rajasthan', type: 'city', coords: [25.44, 75.64] },
  { name: 'Kishangarh', hindiName: 'किशनगढ़', state: 'Rajasthan', district: 'Ajmer', type: 'city', coords: [26.5772, 74.8631] },
  { name: 'Pushkar', hindiName: 'पुष्कर', state: 'Rajasthan', district: 'Ajmer', type: 'town', coords: [26.4886, 74.5509] },
  { name: 'Beawar', hindiName: 'ब्यावर', state: 'Rajasthan', type: 'city', coords: [26.1, 74.32] },
  { name: 'Pali', hindiName: 'पाली', state: 'Rajasthan', type: 'city', coords: [25.77, 73.33] },
  { name: 'Sojat', hindiName: 'सोजत', state: 'Rajasthan', district: 'Pali', type: 'town', coords: [25.92, 73.67] },
  { name: 'Sumerpur', hindiName: 'सुमेरपुर', state: 'Rajasthan', district: 'Pali', type: 'town', coords: [25.15, 73.08] },
  { name: 'Abu Road', hindiName: 'आबू रोड', state: 'Rajasthan', district: 'Sirohi', type: 'town', coords: [24.48, 72.78] },
  { name: 'Sirohi', hindiName: 'सिरोही', state: 'Rajasthan', type: 'city', coords: [24.88, 72.86] },
  { name: 'Alwar', hindiName: 'अलवर', state: 'Rajasthan', type: 'city', coords: [27.553, 76.6346] },
  { name: 'Bharatpur', hindiName: 'भरतपुर', state: 'Rajasthan', type: 'city', coords: [27.2173, 77.49] },
  { name: 'Fatehpur Sikri', hindiName: 'फतेहपुर सीकरी', state: 'Uttar Pradesh', district: 'Agra', type: 'town', coords: [27.091, 77.671] },
  { name: 'Firozabad', hindiName: 'फिरोजाबाद', state: 'Uttar Pradesh', type: 'city', coords: [27.15, 78.4] },
  { name: 'Shikohabad', hindiName: 'शिकोहाबाद', state: 'Uttar Pradesh', district: 'Firozabad', type: 'town', coords: [27.1, 78.6] },
  { name: 'Etawah', hindiName: 'इटावा', state: 'Uttar Pradesh', type: 'city', coords: [26.78, 79.03] },
  { name: 'Auraiya', hindiName: 'औरैया', state: 'Uttar Pradesh', type: 'city', coords: [26.47, 79.52] },
  { name: 'Akbarpur (Kanpur Dehat)', hindiName: 'अकबरपुर', state: 'Uttar Pradesh', district: 'Kanpur Dehat', type: 'town', coords: [26.43, 79.95] },
  { name: 'Bithoor', hindiName: 'बिठूर', state: 'Uttar Pradesh', district: 'Kanpur Nagar', type: 'town', coords: [26.614, 80.274] },
  { name: 'Ghatampur', hindiName: 'घाटमपुर', state: 'Uttar Pradesh', district: 'Kanpur Nagar', type: 'town', coords: [26.16, 80.17] },
  { name: 'Fatehpur (UP)', hindiName: 'फतेहपुर', state: 'Uttar Pradesh', type: 'city', coords: [25.92, 80.8] },
  { name: 'Panipat', hindiName: 'पानीपत', state: 'Haryana', type: 'city', coords: [29.3909, 76.9635] },
  { name: 'Karnal', hindiName: 'करनाल', state: 'Haryana', type: 'city', coords: [29.6857, 76.9905] },
  { name: 'Kurukshetra', hindiName: 'कुरुक्षेत्र', state: 'Haryana', type: 'city', coords: [29.9695, 76.8783] },
  { name: 'Ambala', hindiName: 'अंबाला', state: 'Haryana', type: 'city', coords: [30.3782, 76.7767] },
  { name: 'Ludhiana', hindiName: 'लुधियाना', state: 'Punjab', type: 'city', coords: [30.901, 75.8573] },
  { name: 'Jalandhar', hindiName: 'जालंधर', state: 'Punjab', type: 'city', coords: [31.326, 75.5762] },
  { name: 'Sonipat', hindiName: 'सोनीपत', state: 'Haryana', type: 'city', coords: [28.9931, 77.0151] },
  { name: 'Murthal', hindiName: 'मुरथल', state: 'Haryana', district: 'Sonipat', type: 'village', coords: [29.035, 77.078] },
  { name: 'Samalkha', hindiName: 'समालखा', state: 'Haryana', district: 'Panipat', type: 'town', coords: [29.23, 77.01] },
  { name: 'Gharaunda', hindiName: 'घरौंडा', state: 'Haryana', district: 'Karnal', type: 'town', coords: [29.54, 76.97] },
  { name: 'Rohtak', hindiName: 'रोहतक', state: 'Haryana', type: 'city', coords: [28.8955, 76.6066] },
  { name: 'Bahadurgarh', hindiName: 'बहादुरगढ़', state: 'Haryana', district: 'Jhajjar', type: 'city', coords: [28.6925, 76.9242] },
  { name: 'Jhajjar', hindiName: 'झज्जर', state: 'Haryana', type: 'city', coords: [28.61, 76.65] },
  { name: 'Hisar', hindiName: 'हिसार', state: 'Haryana', type: 'city', coords: [29.1492, 75.7217] },
  { name: 'Hansi', hindiName: 'हांसी', state: 'Haryana', district: 'Hisar', type: 'town', coords: [29.1, 75.96] },
  { name: 'Palwal', hindiName: 'पलवल', state: 'Haryana', type: 'city', coords: [28.1444, 77.3278] },
  { name: 'Hodal', hindiName: 'होडल', state: 'Haryana', district: 'Palwal', type: 'town', coords: [27.8925, 77.3711] },
  { name: 'Kosi Kalan', hindiName: 'कोसी कलां', state: 'Uttar Pradesh', district: 'Mathura', type: 'town', coords: [27.7944, 77.4333] },
  { name: 'Hinjawadi', hindiName: 'हिंजवडी', state: 'Maharashtra', district: 'Pune', type: 'locality', coords: [18.5913, 73.7389] },
  { name: 'Talegaon Dabhade', hindiName: 'तळेगाव दाभाडे', state: 'Maharashtra', district: 'Pune', type: 'town', coords: [18.73, 73.68] },
  { name: 'Chakan', hindiName: 'चाकण', state: 'Maharashtra', district: 'Pune', type: 'town', coords: [18.76, 73.85] },
  { name: 'Khed (Rajgurunagar)', hindiName: 'खेड (राजगुरुनगर)', state: 'Maharashtra', district: 'Pune', coords: [18.8475, 73.9022], type: 'town' },
  { name: 'Lonavala', hindiName: 'लोणावळा', state: 'Maharashtra', district: 'Pune', type: 'town', coords: [18.7557, 73.4091] },
  { name: 'Khandala', hindiName: 'खंडाळा', state: 'Maharashtra', district: 'Pune', type: 'town', coords: [18.762, 73.375] },
  { name: 'Khopoli', hindiName: 'खोपोली', state: 'Maharashtra', district: 'Raigad', type: 'town', coords: [18.788, 73.344] },
  { name: 'Panvel', hindiName: 'पनवेल', state: 'Maharashtra', district: 'Raigad', type: 'city', coords: [18.9894, 73.1175] },
  { name: 'Thane', hindiName: 'ठाणे', state: 'Maharashtra', type: 'city', coords: [19.2183, 72.9781] },
  { name: 'Kalyan', hindiName: 'कल्याण', state: 'Maharashtra', district: 'Thane', type: 'city', coords: [19.2437, 73.1355] },
  { name: 'Bhiwandi', hindiName: 'भिवंडी', state: 'Maharashtra', district: 'Thane', type: 'city', coords: [19.2967, 73.0631] },
  { name: 'Vasai-Virar', hindiName: 'वसई-विरार', state: 'Maharashtra', district: 'Palghar', type: 'city', coords: [19.3919, 72.8397] },
  { name: 'Shirwal', hindiName: 'शिरवळ', state: 'Maharashtra', district: 'Satara', type: 'village', coords: [18.136, 74.014] },
  { name: 'Wai', hindiName: 'वाई', state: 'Maharashtra', district: 'Satara', type: 'town', coords: [17.947, 73.894] },
  { name: 'Karad', hindiName: 'कराड', state: 'Maharashtra', district: 'Satara', type: 'city', coords: [17.28, 74.2] },
  { name: 'Islampur', hindiName: 'इस्लामपूर', state: 'Maharashtra', district: 'Sangli', type: 'town', coords: [17.05, 74.26] },
  { name: 'Kagal', hindiName: 'कागल', state: 'Maharashtra', district: 'Kolhapur', type: 'town', coords: [16.58, 74.32] },
  { name: 'Nipani', hindiName: 'निपाणी', state: 'Karnataka', district: 'Belagavi', type: 'town', coords: [16.4, 74.38] },
  { name: 'Sankeshwar', hindiName: 'संकेश्वर', state: 'Karnataka', district: 'Belagavi', type: 'town', coords: [16.26, 74.48] },
  { name: 'Sinnar', hindiName: 'सिन्नर', state: 'Maharashtra', district: 'Nashik', type: 'town', coords: [19.85, 73.99] },
  { name: 'Igatpuri', hindiName: 'इगतपुरी', state: 'Maharashtra', district: 'Nashik', type: 'town', coords: [19.69, 73.56] },
  { name: 'Kopargaon', hindiName: 'कोपरगाव', state: 'Maharashtra', district: 'Ahmednagar', type: 'town', coords: [19.89, 74.48] },
  { name: 'Sangamner', hindiName: 'संगमनेर', state: 'Maharashtra', district: 'Ahmednagar', type: 'city', coords: [19.57, 74.21] },
  { name: 'Ahmednagar', hindiName: 'अहमदनगर', state: 'Maharashtra', type: 'city', coords: [19.095, 74.749] },
  { name: 'Nadiad', hindiName: 'नडियाद', state: 'Gujarat', district: 'Kheda', type: 'city', coords: [22.69, 72.86] },
  { name: 'Anand', hindiName: 'आनंद', state: 'Gujarat', type: 'city', coords: [22.56, 72.95] },
  { name: 'Bharuch', hindiName: 'भरूच', state: 'Gujarat', type: 'city', coords: [21.7, 72.99] },
  { name: 'Ankleshwar', hindiName: 'अंकलेश्वर', state: 'Gujarat', district: 'Bharuch', type: 'town', coords: [21.63, 73.0] },
  { name: 'Navsari', hindiName: 'नवसारी', state: 'Gujarat', type: 'city', coords: [20.95, 72.93] },
  { name: 'Valsad', hindiName: 'वलसाड', state: 'Gujarat', type: 'city', coords: [20.61, 72.93] },
  { name: 'Vapi', hindiName: 'वापी', state: 'Gujarat', district: 'Valsad', type: 'city', coords: [20.38, 72.91] },
  { name: 'Barhi', hindiName: 'बरही', state: 'Jharkhand', district: 'Hazaribagh', coords: [24.3006, 85.4217], type: 'town' },
  { name: 'Rampur', hindiName: 'रामपुर', state: 'Uttar Pradesh', coords: [28.8154, 79.025], type: 'city' },
  { name: 'Shahjahanpur', hindiName: 'शाहजहांपुर', state: 'Uttar Pradesh', coords: [27.8821, 79.9113], type: 'city' },
  { name: 'Muzaffarnagar', hindiName: 'मुजफ्फरनगर', state: 'Uttar Pradesh', coords: [29.4727, 77.7085], type: 'city' },
  { name: 'Saharanpur', hindiName: 'सहारनपुर', state: 'Uttar Pradesh', coords: [29.964, 77.546], type: 'city' },
  { name: 'Roorkee', hindiName: 'रुड़की', state: 'Uttarakhand', district: 'Haridwar', coords: [29.8543, 77.888], type: 'town' },
  { name: 'Haridwar', hindiName: 'हरिद्वार', state: 'Uttarakhand', coords: [29.9457, 78.1642], type: 'city' },
  { name: 'Rishikesh', hindiName: 'ऋषिकेश', state: 'Uttarakhand', coords: [30.0869, 78.2676], type: 'town' },
  { name: 'Mohali', hindiName: 'मोहाली', state: 'Punjab', coords: [30.7046, 76.7179], type: 'city' },
  { name: 'Panchkula', hindiName: 'पंचकूला', state: 'Haryana', coords: [30.6942, 76.8606], type: 'city' },
];

// In-memory cache for fast search queries
const searchCache = new Map<string, LocationSuggestion[]>();

/**
 * Instant synchronous lookup against curated Indian places (0ms response)
 */
export function getInstantCuratedMatches(query: string): LocationSuggestion[] {
  const cleanQuery = query.trim().toLowerCase();
  if (!cleanQuery || cleanQuery.length < 2) return [];

  const tokens = cleanQuery.split(/[\s,]+/).filter(Boolean);
  return CURATED_INDIAN_PLACES.filter((place) => {
    return tokens.every(
      (t) =>
        place.name.toLowerCase().includes(t) ||
        (place.hindiName && place.hindiName.includes(t)) ||
        (place.state && place.state.toLowerCase().includes(t)) ||
        (place.district && place.district.toLowerCase().includes(t)) ||
        (place.subdistrict && place.subdistrict.toLowerCase().includes(t))
    );
  }).slice(0, 7);
}

/**
 * Search ANY Indian village, tehsil, town, locality, or city.
 * Combines instant offline places with live OpenStreetMap Nominatim (jsonv2 with CORS)
 * and Photon OSM geocoder fallback.
 */
export async function searchAnyLocation(query: string): Promise<LocationSuggestion[]> {
  const cleanQuery = query.trim().toLowerCase();
  if (!cleanQuery || cleanQuery.length < 2) return [];

  // Check cache
  if (searchCache.has(cleanQuery)) {
    return searchCache.get(cleanQuery)!;
  }

  // 1. Fast match against curated places
  const localMatches = getInstantCuratedMatches(cleanQuery);

  // 2. Query live OpenStreetMap Nominatim (format=jsonv2 provides Access-Control-Allow-Origin: *)
  let apiMatches: LocationSuggestion[] = [];

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5500);

    const nominatimUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
      query
    )}&countrycodes=in&addressdetails=1&extratags=1&namedetails=1&limit=12`;

    const res = await fetch(nominatimUrl, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
      },
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        apiMatches = data.map((item: any): LocationSuggestion => {
          const addr = item.address || {};
          const namedetails = item.namedetails || {};
          const hindiName = namedetails['name:hi'] || namedetails.name_hi || undefined;

          // Village / Local Area Name
          const placeName =
            addr.village ||
            addr.hamlet ||
            addr.isolated_dwelling ||
            addr.suburb ||
            addr.neighbourhood ||
            addr.residential ||
            addr.town ||
            addr.municipality ||
            addr.city ||
            item.name ||
            item.display_name.split(',')[0].trim();

          // Determine specific place type
          let placeType: LocationSuggestion['type'] = 'city';
          if (
            addr.village ||
            addr.hamlet ||
            addr.isolated_dwelling ||
            item.type === 'village' ||
            item.type === 'hamlet' ||
            item.addresstype === 'village' ||
            item.addresstype === 'hamlet'
          ) {
            placeType = 'village';
          } else if (
            addr.suburb ||
            addr.neighbourhood ||
            addr.residential ||
            item.type === 'suburb' ||
            item.type === 'neighbourhood' ||
            item.addresstype === 'suburb'
          ) {
            placeType = 'locality';
          } else if (addr.town || item.type === 'town' || item.addresstype === 'town') {
            placeType = 'town';
          } else if (addr.city || item.type === 'city') {
            placeType = 'city';
          } else {
            placeType = 'locality';
          }

          const subdistrict = addr.county || addr.subdistrict || addr.tehsil || addr.taluk || '';
          const district = addr.state_district || addr.district || '';
          const state = addr.state || 'India';

          // Build clean context string (e.g. "Sanganer Tehsil, Jaipur, Rajasthan")
          const contextParts = [
            subdistrict && subdistrict !== placeName ? subdistrict : null,
            district && district !== placeName && district !== subdistrict ? district : null,
            state,
          ].filter(Boolean);

          return {
            name: placeName,
            hindiName,
            state,
            district: district || undefined,
            subdistrict: subdistrict || undefined,
            formattedAddress: contextParts.join(', '),
            type: placeType,
            coords: [parseFloat(item.lat), parseFloat(item.lon)],
          };
        });
      }
    }
  } catch {
    // If Nominatim timed out or failed, attempt Photon OSM geocoder fallback
    try {
      const photonController = new AbortController();
      const photonTimeout = setTimeout(() => photonController.abort(), 4500);

      const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=10`;
      const pRes = await fetch(photonUrl, {
        signal: photonController.signal,
        headers: { Accept: 'application/json' },
      });
      clearTimeout(photonTimeout);

      if (pRes.ok) {
        const pData = await pRes.json();
        if (pData.features && Array.isArray(pData.features)) {
          apiMatches = pData.features
            .filter((f: any) => f.properties?.countrycode === 'IN' || f.properties?.country === 'India')
            .map((f: any): LocationSuggestion => {
              const p = f.properties || {};
              const placeName = p.name || p.city || p.district || 'Location';
              let placeType: LocationSuggestion['type'] = 'locality';
              if (p.osm_value === 'village' || p.osm_value === 'hamlet') {
                placeType = 'village';
              } else if (p.osm_value === 'town') {
                placeType = 'town';
              } else if (p.type === 'city' || p.osm_value === 'city') {
                placeType = 'city';
              }

              const contextParts = [p.county, p.district, p.state].filter(Boolean);

              return {
                name: placeName,
                state: p.state || 'India',
                district: p.district || p.county || undefined,
                subdistrict: p.county || undefined,
                formattedAddress: contextParts.join(', '),
                type: placeType,
                coords: [f.geometry.coordinates[1], f.geometry.coordinates[0]],
              };
            });
        }
      }
    } catch {
      // Gracefully fall back to localMatches
    }
  }

  // Combine and deduplicate smartly:
  // If apiMatches found villages or places, prioritize them while keeping high-confidence local matches
  const combined: LocationSuggestion[] = [...apiMatches];

  for (const loc of localMatches) {
    const exists = combined.some(
      (c) =>
        calculateHaversineDistance(c.coords[0], c.coords[1], loc.coords[0], loc.coords[1]) < 6 ||
        (c.name.toLowerCase() === loc.name.toLowerCase() &&
          (c.district || '').toLowerCase() === (loc.district || '').toLowerCase())
    );
    if (!exists) {
      combined.push(loc);
    }
  }

  // If apiMatches was empty, fallback to local matches
  const finalResults = combined.length > 0 ? combined.slice(0, 10) : localMatches;
  searchCache.set(cleanQuery, finalResults);
  return finalResults;
}

/**
 * Fetch real driving road geometry & driving distance via Google Maps Routes API,
 * with fallback to OSRM and highway road-following interpolation
 */
export async function fetchDrivingRoute(
  originCoords: [number, number],
  destCoords: [number, number],
  originName: string,
  destName: string
): Promise<{
  distanceKm: number;
  durationMin: number;
  waypoints: [number, number][];
  isGoogleVerified?: boolean;
  encodedPolyline?: string;
}> {
  // 1. First priority: Google Maps Routes API (Official real road network & live traffic ETA)
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    const res = await fetch('/api/google-routes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        origin: {
          location: {
            latLng: {
              latitude: originCoords[0],
              longitude: originCoords[1],
            },
          },
        },
        destination: {
          location: {
            latLng: {
              latitude: destCoords[0],
              longitude: destCoords[1],
            },
          },
        },
        travelMode: 'DRIVE',
        routingPreference: 'TRAFFIC_AWARE',
      }),
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      if (data.routes && data.routes.length > 0) {
        const gRoute = data.routes[0];
        const distanceKm = Math.round((gRoute.distanceMeters || 0) / 1000);
        const durationSec = parseInt(String(gRoute.duration || '').replace('s', ''), 10) || Math.round((distanceKm / 65) * 3600);
        const durationMin = Math.round(durationSec / 60);

        if (gRoute.polyline?.encodedPolyline) {
          const decoded = decodeGooglePolyline(gRoute.polyline.encodedPolyline);
          if (decoded.length >= 2) {
            // Keep up to 350 high fidelity points for smooth map rendering
            let waypoints: [number, number][] = decoded;
            if (decoded.length > 350) {
              const step = Math.ceil(decoded.length / 300);
              waypoints = decoded.filter((_, idx) => idx % step === 0 || idx === decoded.length - 1);
            }

            return {
              distanceKm: Math.max(1, distanceKm),
              durationMin: Math.max(5, durationMin),
              waypoints,
              isGoogleVerified: true,
              encodedPolyline: gRoute.polyline.encodedPolyline,
            };
          }
        }
      }
    }
  } catch {
    // Continue to fallback routing services
  }

  // 2. Secondary fallback: OSRM driving engine (Free Open-Source)
  const freeRoutingEndpoints = [
    `https://router.project-osrm.org/route/v1/driving/${originCoords[1]},${originCoords[0]};${destCoords[1]},${destCoords[0]}?overview=full&geometries=geojson`,
    `https://routing.openstreetmap.de/routed-car/route/v1/driving/${originCoords[1]},${originCoords[0]};${destCoords[1]},${destCoords[0]}?overview=full&geometries=geojson`,
  ];

  for (const osrmUrl of freeRoutingEndpoints) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5000);

      const res = await fetch(osrmUrl, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        if (data.routes && data.routes.length > 0) {
          const route = data.routes[0];
          const distanceKm = Math.round(route.distance / 1000);
          const durationMin = Math.round(route.duration / 60);

          // OSRM coordinates are [lon, lat] -> convert to [lat, lng]
          const rawCoords: [number, number][] = route.geometry.coordinates.map((pt: [number, number]) => [
            pt[1],
            pt[0],
          ]);

          let waypoints: [number, number][] = rawCoords;
          if (rawCoords.length > 200) {
            const step = Math.ceil(rawCoords.length / 160);
            waypoints = rawCoords.filter((_, idx) => idx % step === 0 || idx === rawCoords.length - 1);
          }

          return {
            distanceKm: Math.max(1, distanceKm),
            durationMin: Math.max(5, durationMin),
            waypoints,
            isGoogleVerified: false,
          };
        }
      }
    } catch {
      // Try next free mirror
    }
  }

  // 3. Tertiary fallback calculation:
  const crowDistance = calculateHaversineDistance(
    originCoords[0],
    originCoords[1],
    destCoords[0],
    destCoords[1]
  );
  // Realistic Indian highway factor ~ 1.25
  const distanceKm = Math.round(Math.max(10, crowDistance * 1.25));
  const durationMin = Math.round((distanceKm / 60) * 60);

  const waypoints: [number, number][] = [originCoords];
  const steps = 16;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const curve = Math.sin(t * Math.PI) * 0.08;
    const lat = originCoords[0] + (destCoords[0] - originCoords[0]) * t + curve;
    const lng = originCoords[1] + (destCoords[1] - originCoords[1]) * t - curve * 0.3;
    waypoints.push([lat, lng]);
  }
  waypoints.push(destCoords);

  return {
    distanceKm,
    durationMin,
    waypoints,
    isGoogleVerified: false,
  };
}

/**
 * Identify or generate realistic toll plazas along any arbitrary route between any cities/villages
 */
export function buildTollPlazasForCustomRoute(
  originCoords: [number, number],
  destCoords: [number, number],
  originName: string,
  destName: string,
  distanceKm: number,
  waypoints: [number, number][]
): TollPlaza[] {
  // If distance is very short (< 25km), typically 0 or at most 1 toll
  if (distanceKm < 20) {
    return [];
  }

  // 1. Check if any known plazas from our real NHAI database lie within 12km of the route waypoints
  const matchedPlazas: TollPlaza[] = [];
  const checkedPlazaIds = new Set<string>();

  for (const knownPlaza of ALL_DIRECTORY_PLAZAS) {
    // Find closest waypoint on route
    let minDistanceToRoute = Infinity;
    let closestWaypointIndex = 0;

    for (let w = 0; w < waypoints.length; w++) {
      const dist = calculateHaversineDistance(
        waypoints[w][0],
        waypoints[w][1],
        knownPlaza.coordinates[0],
        knownPlaza.coordinates[1]
      );
      if (dist < minDistanceToRoute) {
        minDistanceToRoute = dist;
        closestWaypointIndex = w;
      }
    }

    // If plaza is within 12 km of the route line, it's on this highway!
    if (minDistanceToRoute <= 12 && !checkedPlazaIds.has(knownPlaza.id)) {
      checkedPlazaIds.add(knownPlaza.id);
      const progress = closestWaypointIndex / Math.max(1, waypoints.length - 1);
      const kmMark = Math.round(distanceKm * progress);

      matchedPlazas.push({
        ...knownPlaza,
        kmFromStart: Math.max(10, Math.min(distanceKm - 5, kmMark)),
      });
    }
  }

  // Sort matched plazas by km from start
  matchedPlazas.sort((a, b) => a.kmFromStart - b.kmFromStart);

  // Standard NHAI rule: 1 toll plaza approximately every 55-65 km on 4/6-lane National Highways
  const targetSpacingKm = 60;
  const expectedTolls = Math.max(1, Math.round(distanceKm / targetSpacingKm));

  // If matched known plazas already cover the route with thorough density, use them directly
  if (matchedPlazas.length >= Math.max(2, Math.round(expectedTolls * 0.75))) {
    return matchedPlazas;
  }

  // Otherwise, keep all real matched plazas and fill in the missing intermediate segments
  // so long journeys (e.g. 700+ km) never display only 1 or 2 tolls!
  const finalPlazas: TollPlaza[] = [...matchedPlazas];
  const checkpoints = [
    { km: 0 },
    ...matchedPlazas.map((p) => ({ km: p.kmFromStart })),
    { km: distanceKm },
  ];

  for (let i = 0; i < checkpoints.length - 1; i++) {
    const startKm = checkpoints[i].km;
    const endKm = checkpoints[i + 1].km;
    const gap = endKm - startKm;

    // If gap between consecutive toll plazas (or start/end) is larger than 75 km,
    // generate intermediate NHAI plazas along the route waypoints
    if (gap > 75) {
      const tollsToInsert = Math.floor(gap / targetSpacingKm);
      const stepKm = gap / (tollsToInsert + 1);

      for (let s = 1; s <= tollsToInsert; s++) {
        const targetKm = Math.round(startKm + s * stepKm);
        // Avoid placing a toll within 12km of trip start or destination
        if (targetKm < 15 || targetKm > distanceKm - 10) continue;

        const fraction = targetKm / distanceKm;
        const waypointIndex = Math.min(
          waypoints.length - 1,
          Math.max(0, Math.round((waypoints.length - 1) * fraction))
        );
        const coords = waypoints[waypointIndex] || [
          originCoords[0] + (destCoords[0] - originCoords[0]) * fraction,
          originCoords[1] + (destCoords[1] - originCoords[1]) * fraction,
        ];

        const baseCarSingle = 75 + ((targetKm * 7) % 35) + Math.round(targetSpacingKm * 0.45);
        const baseCarReturn = Math.round(baseCarSingle * 1.5);
        const baseMonthly = Math.round(baseCarSingle * 33);

        finalPlazas.push({
          id: `custom-nh-toll-${targetKm}`,
          name: `Toll Plaza Km ${targetKm} (${originName} - ${destName} Highway)`,
          highway: `National Highway (NH Corridor)`,
          state: fraction < 0.5 ? `${originName} Region` : `${destName} Region`,
          highwayType: 'national_highway',
          kmFromStart: targetKm,
          coordinates: coords,
          operator: 'NHAI / Highway Concessionaire',
          facilities: ['100% FASTag Lanes', 'Highway Nest Rest Stop', '24x7 Ambulance 1033', 'Restrooms'],
          rates: {
            car: { single: baseCarSingle, return: baseCarReturn, monthly: baseMonthly },
            lcv: {
              single: Math.round(baseCarSingle * 1.62),
              return: Math.round(baseCarReturn * 1.62),
              monthly: Math.round(baseMonthly * 1.62),
            },
            bus_truck_2axle: {
              single: Math.round(baseCarSingle * 3.4),
              return: Math.round(baseCarReturn * 3.4),
              monthly: Math.round(baseMonthly * 3.4),
            },
            truck_3axle: {
              single: Math.round(baseCarSingle * 3.7),
              return: Math.round(baseCarReturn * 3.7),
              monthly: Math.round(baseMonthly * 3.7),
            },
            heavy_4_6axle: {
              single: Math.round(baseCarSingle * 5.35),
              return: Math.round(baseCarReturn * 5.35),
              monthly: Math.round(baseMonthly * 5.35),
            },
            oversized_7axle: {
              single: Math.round(baseCarSingle * 6.5),
              return: Math.round(baseCarReturn * 6.5),
              monthly: Math.round(baseMonthly * 6.5),
            },
          },
        });
      }
    }
  }

  finalPlazas.sort((a, b) => a.kmFromStart - b.kmFromStart);
  return finalPlazas;
}

/**
 * Generate State Highway (SH / PWD) toll plazas for the alternative route option
 */
export function buildStateHighwayPlazasForRoute(
  originCoords: [number, number],
  destCoords: [number, number],
  originName: string,
  destName: string,
  distanceKm: number,
  waypoints: [number, number][]
): TollPlaza[] {
  if (distanceKm < 30) {
    return [];
  }

  // State highways typically have fewer toll plazas (1 every 90-110 km)
  const numTolls = Math.max(1, Math.round(distanceKm / 95));
  const plazas: TollPlaza[] = [];

  for (let i = 1; i <= numTolls; i++) {
    const fraction = i / (numTolls + 1);
    const targetKm = Math.round(distanceKm * fraction);

    const waypointIndex = Math.min(
      waypoints.length - 1,
      Math.max(0, Math.round((waypoints.length - 1) * fraction))
    );
    const coords = waypoints[waypointIndex] || [
      originCoords[0] + (destCoords[0] - originCoords[0]) * fraction,
      originCoords[1] + (destCoords[1] - originCoords[1]) * fraction,
    ];

    // State highway toll tariff is typically 30-45% lower than National Highways / Expressways
    const baseCarSingle = 50 + ((i * 13) % 20) + Math.round((distanceKm / numTolls) * 0.18);
    const baseCarReturn = Math.round(baseCarSingle * 1.5);
    const baseMonthly = Math.round(baseCarSingle * 30);

    plazas.push({
      id: `state-toll-${i}-${targetKm}`,
      name: `State Highway Toll Plaza Km ${targetKm} (${originName} - ${destName} SH)`,
      highway: `State Highway (SH Corridor / State PWD)`,
      state: fraction < 0.5 ? `${originName} Region` : `${destName} Region`,
      highwayType: 'state_highway',
      kmFromStart: targetKm,
      coordinates: coords,
      operator: 'State PWD / Road Development Corporation',
      facilities: ['FASTag Active', 'State Highway Police', 'First Aid Station'],
      rates: {
        car: { single: baseCarSingle, return: baseCarReturn, monthly: baseMonthly },
        lcv: {
          single: Math.round(baseCarSingle * 1.55),
          return: Math.round(baseCarReturn * 1.55),
          monthly: Math.round(baseMonthly * 1.55),
        },
        bus_truck_2axle: {
          single: Math.round(baseCarSingle * 3.1),
          return: Math.round(baseCarReturn * 3.1),
          monthly: Math.round(baseMonthly * 3.1),
        },
        truck_3axle: {
          single: Math.round(baseCarSingle * 3.4),
          return: Math.round(baseCarReturn * 3.4),
          monthly: Math.round(baseMonthly * 3.4),
        },
        heavy_4_6axle: {
          single: Math.round(baseCarSingle * 4.8),
          return: Math.round(baseCarReturn * 4.8),
          monthly: Math.round(baseMonthly * 4.8),
        },
        oversized_7axle: {
          single: Math.round(baseCarSingle * 5.9),
          return: Math.round(baseCarReturn * 5.9),
          monthly: Math.round(baseMonthly * 5.9),
        },
      },
    });
  }

  return plazas;
}

/**
 * Generate distinct waypoints for a State Highway alignment that curves through regional nodes
 */
export function generateStateHighwayWaypoints(
  originCoords: [number, number],
  destCoords: [number, number],
  primaryWaypoints: [number, number][]
): [number, number][] {
  if (primaryWaypoints.length <= 2) {
    const steps = 12;
    const pts: [number, number][] = [originCoords];
    const dLat = destCoords[0] - originCoords[0];
    const dLng = destCoords[1] - originCoords[1];
    // Perpendicular vector for route divergence
    const pLat = -dLng * 0.18;
    const pLng = dLat * 0.18;

    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const curve = Math.sin(t * Math.PI);
      pts.push([
        originCoords[0] + dLat * t + pLat * curve,
        originCoords[1] + dLng * t + pLng * curve,
      ]);
    }
    pts.push(destCoords);
    return pts;
  }

  // Offset primary waypoints smoothly to represent parallel state road corridor
  const dLat = destCoords[0] - originCoords[0];
  const dLng = destCoords[1] - originCoords[1];
  const pLat = -dLng * 0.14;
  const pLng = dLat * 0.14;

  return primaryWaypoints.map((pt, idx) => {
    if (idx === 0 || idx === primaryWaypoints.length - 1) return pt;
    const t = idx / (primaryWaypoints.length - 1);
    const curve = Math.sin(t * Math.PI);
    return [pt[0] + pLat * curve, pt[1] + pLng * curve] as [number, number];
  });
}

/**
 * Fetches or builds dual route options (NHAI/Expressway vs State Highway) for any origin & destination
 */
export async function fetchMultipleRouteOptions(
  originCoords: [number, number],
  destCoords: [number, number],
  originName: string,
  destName: string
): Promise<RouteOption[]> {
  // 1. Check if there are preset routes matching this origin & destination (forward or reverse)
  const forwardMatches = PRESET_ROUTES.filter(
    (p) =>
      (p.origin.toLowerCase().includes(originName.toLowerCase()) ||
        originName.toLowerCase().includes(p.origin.toLowerCase())) &&
      (p.destination.toLowerCase().includes(destName.toLowerCase()) ||
        destName.toLowerCase().includes(p.destination.toLowerCase()))
  );

  if (forwardMatches.length >= 2) {
    return forwardMatches;
  }

  const reverseMatches = PRESET_ROUTES.filter(
    (p) =>
      (p.origin.toLowerCase().includes(destName.toLowerCase()) ||
        destName.toLowerCase().includes(p.origin.toLowerCase())) &&
      (p.destination.toLowerCase().includes(originName.toLowerCase()) ||
        originName.toLowerCase().includes(p.destination.toLowerCase()))
  );

  if (reverseMatches.length >= 2) {
    return reverseMatches.map((p) => {
      const reversedWaypoints = [...p.waypoints].reverse();
      const reversedPlazas = [...p.plazas]
        .map((plz) => ({
          ...plz,
          kmFromStart: Math.max(5, p.distanceKm - plz.kmFromStart),
        }))
        .sort((a, b) => a.kmFromStart - b.kmFromStart);

      return {
        ...p,
        id: `${p.id}-rev`,
        title: `${originName} to ${destName} (${p.highwayCode})`,
        hindiTitle: `${originName} से ${destName}`,
        origin: originName,
        destination: destName,
        originCoords,
        destCoords,
        waypoints: reversedWaypoints,
        plazas: reversedPlazas,
      };
    });
  }

  // 2. Fetch primary driving route via OSRM
  const primaryDrive = await fetchDrivingRoute(originCoords, destCoords, originName, destName);

  // Primary NHAI / Expressway Route
  const nhPlazas = buildTollPlazasForCustomRoute(
    originCoords,
    destCoords,
    originName,
    destName,
    primaryDrive.distanceKm,
    primaryDrive.waypoints
  );

  const primaryRoute: RouteOption = {
    id: `nh-${originName.toLowerCase()}-${destName.toLowerCase()}`,
    title: `${originName} to ${destName} (via National Highway / Expressway)`,
    hindiTitle: `${originName} से ${destName} (राष्ट्रीय राजमार्ग / NHAI)`,
    origin: originName,
    destination: destName,
    originCoords,
    destCoords,
    distanceKm: primaryDrive.distanceKm,
    estimatedTimeMin: primaryDrive.durationMin,
    highwayCode: 'National Highway (NHAI Corridor)',
    routeCategory: 'nhai_expressway',
    routeCategoryLabel: primaryDrive.isGoogleVerified
      ? 'Google Maps Verified • NHAI Corridor'
      : 'National Highway (NHAI) / Expressway',
    badge: primaryDrive.isGoogleVerified ? 'Google Maps Official' : 'Fastest Corridor',
    description: `High-speed 4/6-lane National Highway corridor connecting ${originName} and ${destName} with full NHAI FASTag toll booths and emergency services.`,
    waypoints: primaryDrive.waypoints,
    plazas: nhPlazas,
    isGoogleVerified: primaryDrive.isGoogleVerified,
    encodedPolyline: primaryDrive.encodedPolyline,
  };

  // State Highway / Regional Alternate Route
  const shWaypoints = generateStateHighwayWaypoints(originCoords, destCoords, primaryDrive.waypoints);
  const shDistanceKm = Math.round(primaryDrive.distanceKm * 1.08); // typically 8% longer through towns
  const shDurationMin = Math.round((shDistanceKm / 48) * 60); // lower avg speed on state roads (~48 km/h)
  const shPlazas = buildStateHighwayPlazasForRoute(
    originCoords,
    destCoords,
    originName,
    destName,
    shDistanceKm,
    shWaypoints
  );

  const stateHighwayRoute: RouteOption = {
    id: `sh-${originName.toLowerCase()}-${destName.toLowerCase()}`,
    title: `${originName} to ${destName} (via State Highway / Regional Corridor)`,
    hindiTitle: `${originName} से ${destName} (राज्य राजमार्ग / State Highway)`,
    origin: originName,
    destination: destName,
    originCoords,
    destCoords,
    distanceKm: shDistanceKm,
    estimatedTimeMin: shDurationMin,
    highwayCode: 'State Highway (SH / PWD Corridor)',
    routeCategory: 'state_highway',
    routeCategoryLabel: 'State Highway (SH) / Regional Alternate',
    badge: 'State Highway Route',
    description: `Alternative route passing through regional towns and State Highway (SH) network. Features lower toll charges and state PWD toll plazas.`,
    waypoints: shWaypoints,
    plazas: shPlazas,
  };

  const matchedPresets = forwardMatches.length > 0 ? forwardMatches : reverseMatches;
  if (matchedPresets.length === 1) {
    // Return the matched preset alongside the generated state highway route or complementary route
    return [matchedPresets[0], stateHighwayRoute];
  }

  return [primaryRoute, stateHighwayRoute];
}
