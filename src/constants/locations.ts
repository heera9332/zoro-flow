/**
 * Global Geographical Data & Select Field Mappings
 *
 * Provides comprehensive data for countries, states/provinces, and cities,
 * complete with typed structures, lookups, and ready-to-use option arrays
 * formatted for Payload CMS select fields and UI form components (shadcn/ui, React Select, HTML select).
 */

export interface SelectOption {
  label: string
  value: string
}

export interface Country {
  code: string
  name: string
  phoneCode?: string
  flag?: string
}

export interface State {
  code: string
  name: string
  countryCode: string
}

export interface City {
  name: string
  stateCode: string
  countryCode: string
}

export interface LocationSelection {
  countryCode?: string
  stateCode?: string
  city?: string
}

/**
 * Complete list of all ISO 3166-1 alpha-2 countries and territories.
 */
export const COUNTRIES: readonly Country[] = [
  { code: "AF", name: "Afghanistan", phoneCode: "+93", flag: "\ud83c\udde6\ud83c\uddeb" },
  { code: "AL", name: "Albania", phoneCode: "+355", flag: "\ud83c\udde6\ud83c\uddf1" },
  { code: "DZ", name: "Algeria", phoneCode: "+213", flag: "\ud83c\udde9\ud83c\uddff" },
  { code: "AS", name: "American Samoa", phoneCode: "+1-684", flag: "\ud83c\udde6\ud83c\uddf8" },
  { code: "AD", name: "Andorra", phoneCode: "+376", flag: "\ud83c\udde6\ud83c\udde9" },
  { code: "AO", name: "Angola", phoneCode: "+244", flag: "\ud83c\udde6\ud83c\uddf4" },
  { code: "AI", name: "Anguilla", phoneCode: "+1-264", flag: "\ud83c\udde6\ud83c\uddee" },
  { code: "AQ", name: "Antarctica", phoneCode: "+672", flag: "\ud83c\udde6\ud83c\uddf6" },
  { code: "AG", name: "Antigua and Barbuda", phoneCode: "+1-268", flag: "\ud83c\udde6\ud83c\uddec" },
  { code: "AR", name: "Argentina", phoneCode: "+54", flag: "\ud83c\udde6\ud83c\uddf7" },
  { code: "AM", name: "Armenia", phoneCode: "+374", flag: "\ud83c\udde6\ud83c\uddf2" },
  { code: "AW", name: "Aruba", phoneCode: "+297", flag: "\ud83c\udde6\ud83c\uddfc" },
  { code: "AU", name: "Australia", phoneCode: "+61", flag: "\ud83c\udde6\ud83c\uddfa" },
  { code: "AT", name: "Austria", phoneCode: "+43", flag: "\ud83c\udde6\ud83c\uddf9" },
  { code: "AZ", name: "Azerbaijan", phoneCode: "+994", flag: "\ud83c\udde6\ud83c\uddff" },
  { code: "BS", name: "Bahamas", phoneCode: "+1-242", flag: "\ud83c\udde7\ud83c\uddf8" },
  { code: "BH", name: "Bahrain", phoneCode: "+973", flag: "\ud83c\udde7\ud83c\udded" },
  { code: "BD", name: "Bangladesh", phoneCode: "+880", flag: "\ud83c\udde7\ud83c\udde9" },
  { code: "BB", name: "Barbados", phoneCode: "+1-246", flag: "\ud83c\udde7\ud83c\udde7" },
  { code: "BY", name: "Belarus", phoneCode: "+375", flag: "\ud83c\udde7\ud83c\uddfe" },
  { code: "BE", name: "Belgium", phoneCode: "+32", flag: "\ud83c\udde7\ud83c\uddea" },
  { code: "BZ", name: "Belize", phoneCode: "+501", flag: "\ud83c\udde7\ud83c\uddff" },
  { code: "BJ", name: "Benin", phoneCode: "+229", flag: "\ud83c\udde7\ud83c\uddef" },
  { code: "BM", name: "Bermuda", phoneCode: "+1-441", flag: "\ud83c\udde7\ud83c\uddf2" },
  { code: "BT", name: "Bhutan", phoneCode: "+975", flag: "\ud83c\udde7\ud83c\uddf9" },
  { code: "BO", name: "Bolivia", phoneCode: "+591", flag: "\ud83c\udde7\ud83c\uddf4" },
  { code: "BA", name: "Bosnia and Herzegovina", phoneCode: "+387", flag: "\ud83c\udde7\ud83c\udde6" },
  { code: "BW", name: "Botswana", phoneCode: "+267", flag: "\ud83c\udde7\ud83c\uddfc" },
  { code: "BR", name: "Brazil", phoneCode: "+55", flag: "\ud83c\udde7\ud83c\uddf7" },
  { code: "IO", name: "British Indian Ocean Territory", phoneCode: "+246", flag: "\ud83c\uddee\ud83c\uddf4" },
  { code: "VG", name: "British Virgin Islands", phoneCode: "+1-284", flag: "\ud83c\uddfb\ud83c\uddec" },
  { code: "BN", name: "Brunei", phoneCode: "+673", flag: "\ud83c\udde7\ud83c\uddf3" },
  { code: "BG", name: "Bulgaria", phoneCode: "+359", flag: "\ud83c\udde7\ud83c\uddec" },
  { code: "BF", name: "Burkina Faso", phoneCode: "+226", flag: "\ud83c\udde7\ud83c\uddeb" },
  { code: "BI", name: "Burundi", phoneCode: "+257", flag: "\ud83c\udde7\ud83c\uddee" },
  { code: "KH", name: "Cambodia", phoneCode: "+855", flag: "\ud83c\uddf0\ud83c\udded" },
  { code: "CM", name: "Cameroon", phoneCode: "+237", flag: "\ud83c\udde8\ud83c\uddf2" },
  { code: "CA", name: "Canada", phoneCode: "+1", flag: "\ud83c\udde8\ud83c\udde6" },
  { code: "CV", name: "Cape Verde", phoneCode: "+238", flag: "\ud83c\udde8\ud83c\uddfb" },
  { code: "KY", name: "Cayman Islands", phoneCode: "+1-345", flag: "\ud83c\uddf0\ud83c\uddfe" },
  { code: "CF", name: "Central African Republic", phoneCode: "+236", flag: "\ud83c\udde8\ud83c\uddeb" },
  { code: "TD", name: "Chad", phoneCode: "+235", flag: "\ud83c\uddf9\ud83c\udde9" },
  { code: "CL", name: "Chile", phoneCode: "+56", flag: "\ud83c\udde8\ud83c\uddf1" },
  { code: "CN", name: "China", phoneCode: "+86", flag: "\ud83c\udde8\ud83c\uddf3" },
  { code: "CX", name: "Christmas Island", phoneCode: "+61", flag: "\ud83c\udde8\ud83c\uddfd" },
  { code: "CC", name: "Cocos (Keeling) Islands", phoneCode: "+61", flag: "\ud83c\udde8\ud83c\udde8" },
  { code: "CO", name: "Colombia", phoneCode: "+57", flag: "\ud83c\udde8\ud83c\uddf4" },
  { code: "KM", name: "Comoros", phoneCode: "+269", flag: "\ud83c\uddf0\ud83c\uddf2" },
  { code: "CG", name: "Congo (Republic)", phoneCode: "+242", flag: "\ud83c\udde8\ud83c\uddec" },
  { code: "CD", name: "Congo (DRC)", phoneCode: "+243", flag: "\ud83c\udde8\ud83c\udde9" },
  { code: "CK", name: "Cook Islands", phoneCode: "+682", flag: "\ud83c\udde8\ud83c\uddf0" },
  { code: "CR", name: "Costa Rica", phoneCode: "+506", flag: "\ud83c\udde8\ud83c\uddf7" },
  { code: "CI", name: "Cote d'Ivoire", phoneCode: "+225", flag: "\ud83c\udde8\ud83c\uddee" },
  { code: "HR", name: "Croatia", phoneCode: "+385", flag: "\ud83c\udded\ud83c\uddf7" },
  { code: "CU", name: "Cuba", phoneCode: "+53", flag: "\ud83c\udde8\ud83c\uddfa" },
  { code: "CW", name: "Curacao", phoneCode: "+599", flag: "\ud83c\udde8\ud83c\uddfc" },
  { code: "CY", name: "Cyprus", phoneCode: "+357", flag: "\ud83c\udde8\ud83c\uddfe" },
  { code: "CZ", name: "Czech Republic", phoneCode: "+420", flag: "\ud83c\udde8\ud83c\uddff" },
  { code: "DK", name: "Denmark", phoneCode: "+45", flag: "\ud83c\udde9\ud83c\uddf0" },
  { code: "DJ", name: "Djibouti", phoneCode: "+253", flag: "\ud83c\udde9\ud83c\uddef" },
  { code: "DM", name: "Dominica", phoneCode: "+1-767", flag: "\ud83c\udde9\ud83c\uddf2" },
  { code: "DO", name: "Dominican Republic", phoneCode: "+1-809", flag: "\ud83c\udde9\ud83c\uddf4" },
  { code: "EC", name: "Ecuador", phoneCode: "+593", flag: "\ud83c\uddea\ud83c\udde8" },
  { code: "EG", name: "Egypt", phoneCode: "+20", flag: "\ud83c\uddea\ud83c\uddec" },
  { code: "SV", name: "El Salvador", phoneCode: "+503", flag: "\ud83c\uddf8\ud83c\uddfb" },
  { code: "GQ", name: "Equatorial Guinea", phoneCode: "+240", flag: "\ud83c\uddec\ud83c\uddf6" },
  { code: "ER", name: "Eritrea", phoneCode: "+291", flag: "\ud83c\uddea\ud83c\uddf7" },
  { code: "EE", name: "Estonia", phoneCode: "+372", flag: "\ud83c\uddea\ud83c\uddea" },
  { code: "SZ", name: "Eswatini", phoneCode: "+268", flag: "\ud83c\uddf8\ud83c\uddff" },
  { code: "ET", name: "Ethiopia", phoneCode: "+251", flag: "\ud83c\uddea\ud83c\uddf9" },
  { code: "FK", name: "Falkland Islands", phoneCode: "+500", flag: "\ud83c\uddeb\ud83c\uddf0" },
  { code: "FO", name: "Faroe Islands", phoneCode: "+298", flag: "\ud83c\uddeb\ud83c\uddf4" },
  { code: "FJ", name: "Fiji", phoneCode: "+679", flag: "\ud83c\uddeb\ud83c\uddef" },
  { code: "FI", name: "Finland", phoneCode: "+358", flag: "\ud83c\uddeb\ud83c\uddee" },
  { code: "FR", name: "France", phoneCode: "+33", flag: "\ud83c\uddeb\ud83c\uddf7" },
  { code: "GF", name: "French Guiana", phoneCode: "+594", flag: "\ud83c\uddec\ud83c\uddeb" },
  { code: "PF", name: "French Polynesia", phoneCode: "+689", flag: "\ud83c\uddf5\ud83c\uddeb" },
  { code: "GA", name: "Gabon", phoneCode: "+241", flag: "\ud83c\uddec\ud83c\udde6" },
  { code: "GM", name: "Gambia", phoneCode: "+220", flag: "\ud83c\uddec\ud83c\uddf2" },
  { code: "GE", name: "Georgia", phoneCode: "+995", flag: "\ud83c\uddec\ud83c\uddea" },
  { code: "DE", name: "Germany", phoneCode: "+49", flag: "\ud83c\udde9\ud83c\uddea" },
  { code: "GH", name: "Ghana", phoneCode: "+233", flag: "\ud83c\uddec\ud83c\udded" },
  { code: "GI", name: "Gibraltar", phoneCode: "+350", flag: "\ud83c\uddec\ud83c\uddee" },
  { code: "GR", name: "Greece", phoneCode: "+30", flag: "\ud83c\uddec\ud83c\uddf7" },
  { code: "GL", name: "Greenland", phoneCode: "+299", flag: "\ud83c\uddec\ud83c\uddf1" },
  { code: "GD", name: "Grenada", phoneCode: "+1-473", flag: "\ud83c\uddec\ud83c\udde9" },
  { code: "GP", name: "Guadeloupe", phoneCode: "+590", flag: "\ud83c\uddec\ud83c\uddf5" },
  { code: "GU", name: "Guam", phoneCode: "+1-671", flag: "\ud83c\uddec\ud83c\uddfa" },
  { code: "GT", name: "Guatemala", phoneCode: "+502", flag: "\ud83c\uddec\ud83c\uddf9" },
  { code: "GG", name: "Guernsey", phoneCode: "+44-1481", flag: "\ud83c\uddec\ud83c\uddec" },
  { code: "GN", name: "Guinea", phoneCode: "+224", flag: "\ud83c\uddec\ud83c\uddf3" },
  { code: "GW", name: "Guinea-Bissau", phoneCode: "+245", flag: "\ud83c\uddec\ud83c\uddfc" },
  { code: "GY", name: "Guyana", phoneCode: "+592", flag: "\ud83c\uddec\ud83c\uddfe" },
  { code: "HT", name: "Haiti", phoneCode: "+509", flag: "\ud83c\udded\ud83c\uddf9" },
  { code: "HN", name: "Honduras", phoneCode: "+504", flag: "\ud83c\udded\ud83c\uddf3" },
  { code: "HK", name: "Hong Kong", phoneCode: "+852", flag: "\ud83c\udded\ud83c\uddf0" },
  { code: "HU", name: "Hungary", phoneCode: "+36", flag: "\ud83c\udded\ud83c\uddfa" },
  { code: "IS", name: "Iceland", phoneCode: "+354", flag: "\ud83c\uddee\ud83c\uddf8" },
  { code: "IN", name: "India", phoneCode: "+91", flag: "\ud83c\uddee\ud83c\uddf3" },
  { code: "ID", name: "Indonesia", phoneCode: "+62", flag: "\ud83c\uddee\ud83c\udde9" },
  { code: "IR", name: "Iran", phoneCode: "+98", flag: "\ud83c\uddee\ud83c\uddf7" },
  { code: "IQ", name: "Iraq", phoneCode: "+964", flag: "\ud83c\uddee\ud83c\uddf6" },
  { code: "IE", name: "Ireland", phoneCode: "+353", flag: "\ud83c\uddee\ud83c\uddea" },
  { code: "IM", name: "Isle of Man", phoneCode: "+44-1624", flag: "\ud83c\uddee\ud83c\uddf2" },
  { code: "IL", name: "Israel", phoneCode: "+972", flag: "\ud83c\uddee\ud83c\uddf1" },
  { code: "IT", name: "Italy", phoneCode: "+39", flag: "\ud83c\uddee\ud83c\uddf9" },
  { code: "JM", name: "Jamaica", phoneCode: "+1-876", flag: "\ud83c\uddef\ud83c\uddf2" },
  { code: "JP", name: "Japan", phoneCode: "+81", flag: "\ud83c\uddef\ud83c\uddf5" },
  { code: "JE", name: "Jersey", phoneCode: "+44-1534", flag: "\ud83c\uddef\ud83c\uddea" },
  { code: "JO", name: "Jordan", phoneCode: "+962", flag: "\ud83c\uddef\ud83c\uddf4" },
  { code: "KZ", name: "Kazakhstan", phoneCode: "+7", flag: "\ud83c\uddf0\ud83c\uddff" },
  { code: "KE", name: "Kenya", phoneCode: "+254", flag: "\ud83c\uddf0\ud83c\uddea" },
  { code: "KI", name: "Kiribati", phoneCode: "+686", flag: "\ud83c\uddf0\ud83c\uddee" },
  { code: "KW", name: "Kuwait", phoneCode: "+965", flag: "\ud83c\uddf0\ud83c\uddfc" },
  { code: "KG", name: "Kyrgyzstan", phoneCode: "+996", flag: "\ud83c\uddf0\ud83c\uddec" },
  { code: "LA", name: "Laos", phoneCode: "+856", flag: "\ud83c\uddf1\ud83c\udde6" },
  { code: "LV", name: "Latvia", phoneCode: "+371", flag: "\ud83c\uddf1\ud83c\uddfb" },
  { code: "LB", name: "Lebanon", phoneCode: "+961", flag: "\ud83c\uddf1\ud83c\udde7" },
  { code: "LS", name: "Lesotho", phoneCode: "+266", flag: "\ud83c\uddf1\ud83c\uddf8" },
  { code: "LR", name: "Liberia", phoneCode: "+231", flag: "\ud83c\uddf1\ud83c\uddf7" },
  { code: "LY", name: "Libya", phoneCode: "+218", flag: "\ud83c\uddf1\ud83c\uddfe" },
  { code: "LI", name: "Liechtenstein", phoneCode: "+423", flag: "\ud83c\uddf1\ud83c\uddee" },
  { code: "LT", name: "Lithuania", phoneCode: "+370", flag: "\ud83c\uddf1\ud83c\uddf9" },
  { code: "LU", name: "Luxembourg", phoneCode: "+352", flag: "\ud83c\uddf1\ud83c\uddfa" },
  { code: "MO", name: "Macao", phoneCode: "+853", flag: "\ud83c\uddf2\ud83c\uddf4" },
  { code: "MG", name: "Madagascar", phoneCode: "+261", flag: "\ud83c\uddf2\ud83c\uddec" },
  { code: "MW", name: "Malawi", phoneCode: "+265", flag: "\ud83c\uddf2\ud83c\uddfc" },
  { code: "MY", name: "Malaysia", phoneCode: "+60", flag: "\ud83c\uddf2\ud83c\uddfe" },
  { code: "MV", name: "Maldives", phoneCode: "+960", flag: "\ud83c\uddf2\ud83c\uddfb" },
  { code: "ML", name: "Mali", phoneCode: "+223", flag: "\ud83c\uddf2\ud83c\uddf1" },
  { code: "MT", name: "Malta", phoneCode: "+356", flag: "\ud83c\uddf2\ud83c\uddf9" },
  { code: "MH", name: "Marshall Islands", phoneCode: "+692", flag: "\ud83c\uddf2\ud83c\udded" },
  { code: "MQ", name: "Martinique", phoneCode: "+596", flag: "\ud83c\uddf2\ud83c\uddf6" },
  { code: "MR", name: "Mauritania", phoneCode: "+222", flag: "\ud83c\uddf2\ud83c\uddf7" },
  { code: "MU", name: "Mauritius", phoneCode: "+230", flag: "\ud83c\uddf2\ud83c\uddfa" },
  { code: "YT", name: "Mayotte", phoneCode: "+262", flag: "\ud83c\uddfe\ud83c\uddf9" },
  { code: "MX", name: "Mexico", phoneCode: "+52", flag: "\ud83c\uddf2\ud83c\uddfd" },
  { code: "FM", name: "Micronesia", phoneCode: "+691", flag: "\ud83c\uddeb\ud83c\uddf2" },
  { code: "MD", name: "Moldova", phoneCode: "+373", flag: "\ud83c\uddf2\ud83c\udde9" },
  { code: "MC", name: "Monaco", phoneCode: "+377", flag: "\ud83c\uddf2\ud83c\udde8" },
  { code: "MN", name: "Mongolia", phoneCode: "+976", flag: "\ud83c\uddf2\ud83c\uddf3" },
  { code: "ME", name: "Montenegro", phoneCode: "+382", flag: "\ud83c\uddf2\ud83c\uddea" },
  { code: "MS", name: "Montserrat", phoneCode: "+1-664", flag: "\ud83c\uddf2\ud83c\uddf8" },
  { code: "MA", name: "Morocco", phoneCode: "+212", flag: "\ud83c\uddf2\ud83c\udde6" },
  { code: "MZ", name: "Mozambique", phoneCode: "+258", flag: "\ud83c\uddf2\ud83c\uddff" },
  { code: "MM", name: "Myanmar", phoneCode: "+95", flag: "\ud83c\uddf2\ud83c\uddf2" },
  { code: "NA", name: "Namibia", phoneCode: "+264", flag: "\ud83c\uddf3\ud83c\udde6" },
  { code: "NR", name: "Nauru", phoneCode: "+674", flag: "\ud83c\uddf3\ud83c\uddf7" },
  { code: "NP", name: "Nepal", phoneCode: "+977", flag: "\ud83c\uddf3\ud83c\uddf5" },
  { code: "NL", name: "Netherlands", phoneCode: "+31", flag: "\ud83c\uddf3\ud83c\uddf1" },
  { code: "NC", name: "New Caledonia", phoneCode: "+687", flag: "\ud83c\uddf3\ud83c\udde8" },
  { code: "NZ", name: "New Zealand", phoneCode: "+64", flag: "\ud83c\uddf3\ud83c\uddff" },
  { code: "NI", name: "Nicaragua", phoneCode: "+505", flag: "\ud83c\uddf3\ud83c\uddee" },
  { code: "NE", name: "Niger", phoneCode: "+227", flag: "\ud83c\uddf3\ud83c\uddea" },
  { code: "NG", name: "Nigeria", phoneCode: "+234", flag: "\ud83c\uddf3\ud83c\uddec" },
  { code: "NU", name: "Niue", phoneCode: "+683", flag: "\ud83c\uddf3\ud83c\uddfa" },
  { code: "NF", name: "Norfolk Island", phoneCode: "+672", flag: "\ud83c\uddf3\ud83c\uddeb" },
  { code: "KP", name: "North Korea", phoneCode: "+850", flag: "\ud83c\uddf0\ud83c\uddf5" },
  { code: "MK", name: "North Macedonia", phoneCode: "+389", flag: "\ud83c\uddf2\ud83c\uddf0" },
  { code: "MP", name: "Northern Mariana Islands", phoneCode: "+1-670", flag: "\ud83c\uddf2\ud83c\uddf5" },
  { code: "NO", name: "Norway", phoneCode: "+47", flag: "\ud83c\uddf3\ud83c\uddf4" },
  { code: "OM", name: "Oman", phoneCode: "+968", flag: "\ud83c\uddf4\ud83c\uddf2" },
  { code: "PK", name: "Pakistan", phoneCode: "+92", flag: "\ud83c\uddf5\ud83c\uddf0" },
  { code: "PW", name: "Palau", phoneCode: "+680", flag: "\ud83c\uddf5\ud83c\uddfc" },
  { code: "PS", name: "Palestine", phoneCode: "+970", flag: "\ud83c\uddf5\ud83c\uddf8" },
  { code: "PA", name: "Panama", phoneCode: "+507", flag: "\ud83c\uddf5\ud83c\udde6" },
  { code: "PG", name: "Papua New Guinea", phoneCode: "+675", flag: "\ud83c\uddf5\ud83c\uddec" },
  { code: "PY", name: "Paraguay", phoneCode: "+595", flag: "\ud83c\uddf5\ud83c\uddfe" },
  { code: "PE", name: "Peru", phoneCode: "+51", flag: "\ud83c\uddf5\ud83c\uddea" },
  { code: "PH", name: "Philippines", phoneCode: "+63", flag: "\ud83c\uddf5\ud83c\udded" },
  { code: "PL", name: "Poland", phoneCode: "+48", flag: "\ud83c\uddf5\ud83c\uddf1" },
  { code: "PT", name: "Portugal", phoneCode: "+351", flag: "\ud83c\uddf5\ud83c\uddf9" },
  { code: "PR", name: "Puerto Rico", phoneCode: "+1-787", flag: "\ud83c\uddf5\ud83c\uddf7" },
  { code: "QA", name: "Qatar", phoneCode: "+974", flag: "\ud83c\uddf6\ud83c\udde6" },
  { code: "RE", name: "Reunion", phoneCode: "+262", flag: "\ud83c\uddf7\ud83c\uddea" },
  { code: "RO", name: "Romania", phoneCode: "+40", flag: "\ud83c\uddf7\ud83c\uddf4" },
  { code: "RU", name: "Russia", phoneCode: "+7", flag: "\ud83c\uddf7\ud83c\uddfa" },
  { code: "RW", name: "Rwanda", phoneCode: "+250", flag: "\ud83c\uddf7\ud83c\uddfc" },
  { code: "BL", name: "Saint Barthelemy", phoneCode: "+590", flag: "\ud83c\udde7\ud83c\uddf1" },
  { code: "SH", name: "Saint Helena", phoneCode: "+290", flag: "\ud83c\uddf8\ud83c\udded" },
  { code: "KN", name: "Saint Kitts and Nevis", phoneCode: "+1-869", flag: "\ud83c\uddf0\ud83c\uddf3" },
  { code: "LC", name: "Saint Lucia", phoneCode: "+1-758", flag: "\ud83c\uddf1\ud83c\udde8" },
  { code: "MF", name: "Saint Martin", phoneCode: "+590", flag: "\ud83c\uddf2\ud83c\uddeb" },
  { code: "PM", name: "Saint Pierre and Miquelon", phoneCode: "+508", flag: "\ud83c\uddf5\ud83c\uddf2" },
  { code: "VC", name: "Saint Vincent and the Grenadines", phoneCode: "+1-784", flag: "\ud83c\uddfb\ud83c\udde8" },
  { code: "WS", name: "Samoa", phoneCode: "+685", flag: "\ud83c\uddfc\ud83c\uddf8" },
  { code: "SM", name: "San Marino", phoneCode: "+378", flag: "\ud83c\uddf8\ud83c\uddf2" },
  { code: "ST", name: "Sao Tome and Principe", phoneCode: "+239", flag: "\ud83c\uddf8\ud83c\uddf9" },
  { code: "SA", name: "Saudi Arabia", phoneCode: "+966", flag: "\ud83c\uddf8\ud83c\udde6" },
  { code: "SN", name: "Senegal", phoneCode: "+221", flag: "\ud83c\uddf8\ud83c\uddf3" },
  { code: "RS", name: "Serbia", phoneCode: "+381", flag: "\ud83c\uddf7\ud83c\uddf8" },
  { code: "SC", name: "Seychelles", phoneCode: "+248", flag: "\ud83c\uddf8\ud83c\udde8" },
  { code: "SL", name: "Sierra Leone", phoneCode: "+232", flag: "\ud83c\uddf8\ud83c\uddf1" },
  { code: "SG", name: "Singapore", phoneCode: "+65", flag: "\ud83c\uddf8\ud83c\uddec" },
  { code: "SX", name: "Sint Maarten", phoneCode: "+1-721", flag: "\ud83c\uddf8\ud83c\uddfd" },
  { code: "SK", name: "Slovakia", phoneCode: "+421", flag: "\ud83c\uddf8\ud83c\uddf0" },
  { code: "SI", name: "Slovenia", phoneCode: "+386", flag: "\ud83c\uddf8\ud83c\uddee" },
  { code: "SB", name: "Solomon Islands", phoneCode: "+677", flag: "\ud83c\uddf8\ud83c\udde7" },
  { code: "SO", name: "Somalia", phoneCode: "+252", flag: "\ud83c\uddf8\ud83c\uddf4" },
  { code: "ZA", name: "South Africa", phoneCode: "+27", flag: "\ud83c\uddff\ud83c\udde6" },
  { code: "KR", name: "South Korea", phoneCode: "+82", flag: "\ud83c\uddf0\ud83c\uddf7" },
  { code: "SS", name: "South Sudan", phoneCode: "+211", flag: "\ud83c\uddf8\ud83c\uddf8" },
  { code: "ES", name: "Spain", phoneCode: "+34", flag: "\ud83c\uddea\ud83c\uddf8" },
  { code: "LK", name: "Sri Lanka", phoneCode: "+94", flag: "\ud83c\uddf1\ud83c\uddf0" },
  { code: "SD", name: "Sudan", phoneCode: "+249", flag: "\ud83c\uddf8\ud83c\udde9" },
  { code: "SR", name: "Suriname", phoneCode: "+597", flag: "\ud83c\uddf8\ud83c\uddf7" },
  { code: "SE", name: "Sweden", phoneCode: "+46", flag: "\ud83c\uddf8\ud83c\uddea" },
  { code: "CH", name: "Switzerland", phoneCode: "+41", flag: "\ud83c\udde8\ud83c\udded" },
  { code: "SY", name: "Syria", phoneCode: "+963", flag: "\ud83c\uddf8\ud83c\uddfe" },
  { code: "TW", name: "Taiwan", phoneCode: "+886", flag: "\ud83c\uddf9\ud83c\uddfc" },
  { code: "TJ", name: "Tajikistan", phoneCode: "+992", flag: "\ud83c\uddf9\ud83c\uddef" },
  { code: "TZ", name: "Tanzania", phoneCode: "+255", flag: "\ud83c\uddf9\ud83c\uddff" },
  { code: "TH", name: "Thailand", phoneCode: "+66", flag: "\ud83c\uddf9\ud83c\udded" },
  { code: "TL", name: "Timor-Leste", phoneCode: "+670", flag: "\ud83c\uddf9\ud83c\uddf1" },
  { code: "TG", name: "Togo", phoneCode: "+228", flag: "\ud83c\uddf9\ud83c\uddec" },
  { code: "TK", name: "Tokelau", phoneCode: "+690", flag: "\ud83c\uddf9\ud83c\uddf0" },
  { code: "TO", name: "Tonga", phoneCode: "+676", flag: "\ud83c\uddf9\ud83c\uddf4" },
  { code: "TT", name: "Trinidad and Tobago", phoneCode: "+1-868", flag: "\ud83c\uddf9\ud83c\uddf9" },
  { code: "TN", name: "Tunisia", phoneCode: "+216", flag: "\ud83c\uddf9\ud83c\uddf3" },
  { code: "TR", name: "Turkey", phoneCode: "+90", flag: "\ud83c\uddf9\ud83c\uddf7" },
  { code: "TM", name: "Turkmenistan", phoneCode: "+993", flag: "\ud83c\uddf9\ud83c\uddf2" },
  { code: "TC", name: "Turks and Caicos Islands", phoneCode: "+1-649", flag: "\ud83c\uddf9\ud83c\udde8" },
  { code: "TV", name: "Tuvalu", phoneCode: "+688", flag: "\ud83c\uddf9\ud83c\uddfb" },
  { code: "UG", name: "Uganda", phoneCode: "+256", flag: "\ud83c\uddfa\ud83c\uddec" },
  { code: "UA", name: "Ukraine", phoneCode: "+380", flag: "\ud83c\uddfa\ud83c\udde6" },
  { code: "AE", name: "United Arab Emirates", phoneCode: "+971", flag: "\ud83c\udde6\ud83c\uddea" },
  { code: "GB", name: "United Kingdom", phoneCode: "+44", flag: "\ud83c\uddec\ud83c\udde7" },
  { code: "US", name: "United States", phoneCode: "+1", flag: "\ud83c\uddfa\ud83c\uddf8" },
  { code: "UY", name: "Uruguay", phoneCode: "+598", flag: "\ud83c\uddfa\ud83c\uddfe" },
  { code: "UZ", name: "Uzbekistan", phoneCode: "+998", flag: "\ud83c\uddfa\ud83c\uddff" },
  { code: "VU", name: "Vanuatu", phoneCode: "+678", flag: "\ud83c\uddfb\ud83c\uddfa" },
  { code: "VA", name: "Vatican City", phoneCode: "+379", flag: "\ud83c\uddfb\ud83c\udde6" },
  { code: "VE", name: "Venezuela", phoneCode: "+58", flag: "\ud83c\uddfb\ud83c\uddea" },
  { code: "VN", name: "Vietnam", phoneCode: "+84", flag: "\ud83c\uddfb\ud83c\uddf3" },
  { code: "VI", name: "Virgin Islands (US)", phoneCode: "+1-340", flag: "\ud83c\uddfb\ud83c\uddee" },
  { code: "WF", name: "Wallis and Futuna", phoneCode: "+681", flag: "\ud83c\uddfc\ud83c\uddeb" },
  { code: "EH", name: "Western Sahara", phoneCode: "+212", flag: "\ud83c\uddea\ud83c\udded" },
  { code: "YE", name: "Yemen", phoneCode: "+967", flag: "\ud83c\uddfe\ud83c\uddea" },
  { code: "ZM", name: "Zambia", phoneCode: "+260", flag: "\ud83c\uddff\ud83c\uddf2" },
  { code: "ZW", name: "Zimbabwe", phoneCode: "+263", flag: "\ud83c\uddff\ud83c\uddfc" },
] as const

/**
 * Ready-to-use Country options for Select fields, sorted alphabetically by country name.
 * Suitable directly in Payload collection select fields:
 *   options: COUNTRY_OPTIONS
 */
export const COUNTRY_OPTIONS: readonly SelectOption[] = COUNTRIES.map((c) => ({
  label: c.name,
  value: c.code,
})).sort((a, b) => a.label.localeCompare(b.label))

/**
 * States/Provinces mapped by Country ISO code.
 */
export const STATES_BY_COUNTRY: Record<string, readonly State[]> = {
  "US": [
    { code: "AL", name: "Alabama", countryCode: "US" },
    { code: "AK", name: "Alaska", countryCode: "US" },
    { code: "AZ", name: "Arizona", countryCode: "US" },
    { code: "AR", name: "Arkansas", countryCode: "US" },
    { code: "CA", name: "California", countryCode: "US" },
    { code: "CO", name: "Colorado", countryCode: "US" },
    { code: "CT", name: "Connecticut", countryCode: "US" },
    { code: "DE", name: "Delaware", countryCode: "US" },
    { code: "FL", name: "Florida", countryCode: "US" },
    { code: "GA", name: "Georgia", countryCode: "US" },
    { code: "HI", name: "Hawaii", countryCode: "US" },
    { code: "ID", name: "Idaho", countryCode: "US" },
    { code: "IL", name: "Illinois", countryCode: "US" },
    { code: "IN", name: "Indiana", countryCode: "US" },
    { code: "IA", name: "Iowa", countryCode: "US" },
    { code: "KS", name: "Kansas", countryCode: "US" },
    { code: "KY", name: "Kentucky", countryCode: "US" },
    { code: "LA", name: "Louisiana", countryCode: "US" },
    { code: "ME", name: "Maine", countryCode: "US" },
    { code: "MD", name: "Maryland", countryCode: "US" },
    { code: "MA", name: "Massachusetts", countryCode: "US" },
    { code: "MI", name: "Michigan", countryCode: "US" },
    { code: "MN", name: "Minnesota", countryCode: "US" },
    { code: "MS", name: "Mississippi", countryCode: "US" },
    { code: "MO", name: "Missouri", countryCode: "US" },
    { code: "MT", name: "Montana", countryCode: "US" },
    { code: "NE", name: "Nebraska", countryCode: "US" },
    { code: "NV", name: "Nevada", countryCode: "US" },
    { code: "NH", name: "New Hampshire", countryCode: "US" },
    { code: "NJ", name: "New Jersey", countryCode: "US" },
    { code: "NM", name: "New Mexico", countryCode: "US" },
    { code: "NY", name: "New York", countryCode: "US" },
    { code: "NC", name: "North Carolina", countryCode: "US" },
    { code: "ND", name: "North Dakota", countryCode: "US" },
    { code: "OH", name: "Ohio", countryCode: "US" },
    { code: "OK", name: "Oklahoma", countryCode: "US" },
    { code: "OR", name: "Oregon", countryCode: "US" },
    { code: "PA", name: "Pennsylvania", countryCode: "US" },
    { code: "RI", name: "Rhode Island", countryCode: "US" },
    { code: "SC", name: "South Carolina", countryCode: "US" },
    { code: "SD", name: "South Dakota", countryCode: "US" },
    { code: "TN", name: "Tennessee", countryCode: "US" },
    { code: "TX", name: "Texas", countryCode: "US" },
    { code: "UT", name: "Utah", countryCode: "US" },
    { code: "VT", name: "Vermont", countryCode: "US" },
    { code: "VA", name: "Virginia", countryCode: "US" },
    { code: "WA", name: "Washington", countryCode: "US" },
    { code: "WV", name: "West Virginia", countryCode: "US" },
    { code: "WI", name: "Wisconsin", countryCode: "US" },
    { code: "WY", name: "Wyoming", countryCode: "US" },
    { code: "DC", name: "District of Columbia", countryCode: "US" },
    { code: "PR", name: "Puerto Rico", countryCode: "US" },
  ],
  "IN": [
    { code: "AP", name: "Andhra Pradesh", countryCode: "IN" },
    { code: "AR", name: "Arunachal Pradesh", countryCode: "IN" },
    { code: "AS", name: "Assam", countryCode: "IN" },
    { code: "BR", name: "Bihar", countryCode: "IN" },
    { code: "CG", name: "Chhattisgarh", countryCode: "IN" },
    { code: "GA", name: "Goa", countryCode: "IN" },
    { code: "GJ", name: "Gujarat", countryCode: "IN" },
    { code: "HR", name: "Haryana", countryCode: "IN" },
    { code: "HP", name: "Himachal Pradesh", countryCode: "IN" },
    { code: "JH", name: "Jharkhand", countryCode: "IN" },
    { code: "KA", name: "Karnataka", countryCode: "IN" },
    { code: "KL", name: "Kerala", countryCode: "IN" },
    { code: "MP", name: "Madhya Pradesh", countryCode: "IN" },
    { code: "MH", name: "Maharashtra", countryCode: "IN" },
    { code: "MN", name: "Manipur", countryCode: "IN" },
    { code: "ML", name: "Meghalaya", countryCode: "IN" },
    { code: "MZ", name: "Mizoram", countryCode: "IN" },
    { code: "NL", name: "Nagaland", countryCode: "IN" },
    { code: "OD", name: "Odisha", countryCode: "IN" },
    { code: "PB", name: "Punjab", countryCode: "IN" },
    { code: "RJ", name: "Rajasthan", countryCode: "IN" },
    { code: "SK", name: "Sikkim", countryCode: "IN" },
    { code: "TN", name: "Tamil Nadu", countryCode: "IN" },
    { code: "TS", name: "Telangana", countryCode: "IN" },
    { code: "TR", name: "Tripura", countryCode: "IN" },
    { code: "UP", name: "Uttar Pradesh", countryCode: "IN" },
    { code: "UK", name: "Uttarakhand", countryCode: "IN" },
    { code: "WB", name: "West Bengal", countryCode: "IN" },
    { code: "AN", name: "Andaman and Nicobar Islands", countryCode: "IN" },
    { code: "CH", name: "Chandigarh", countryCode: "IN" },
    { code: "DH", name: "Dadra and Nagar Haveli and Daman and Diu", countryCode: "IN" },
    { code: "DL", name: "Delhi", countryCode: "IN" },
    { code: "JK", name: "Jammu and Kashmir", countryCode: "IN" },
    { code: "LA", name: "Ladakh", countryCode: "IN" },
    { code: "LD", name: "Lakshadweep", countryCode: "IN" },
    { code: "PY", name: "Puducherry", countryCode: "IN" },
  ],
  "CA": [
    { code: "AB", name: "Alberta", countryCode: "CA" },
    { code: "BC", name: "British Columbia", countryCode: "CA" },
    { code: "MB", name: "Manitoba", countryCode: "CA" },
    { code: "NB", name: "New Brunswick", countryCode: "CA" },
    { code: "NL", name: "Newfoundland and Labrador", countryCode: "CA" },
    { code: "NS", name: "Nova Scotia", countryCode: "CA" },
    { code: "ON", name: "Ontario", countryCode: "CA" },
    { code: "PE", name: "Prince Edward Island", countryCode: "CA" },
    { code: "QC", name: "Quebec", countryCode: "CA" },
    { code: "SK", name: "Saskatchewan", countryCode: "CA" },
    { code: "NT", name: "Northwest Territories", countryCode: "CA" },
    { code: "NU", name: "Nunavut", countryCode: "CA" },
    { code: "YT", name: "Yukon", countryCode: "CA" },
  ],
  "GB": [
    { code: "ENG", name: "England", countryCode: "GB" },
    { code: "SCT", name: "Scotland", countryCode: "GB" },
    { code: "WLS", name: "Wales", countryCode: "GB" },
    { code: "NIR", name: "Northern Ireland", countryCode: "GB" },
  ],
  "AU": [
    { code: "NSW", name: "New South Wales", countryCode: "AU" },
    { code: "VIC", name: "Victoria", countryCode: "AU" },
    { code: "QLD", name: "Queensland", countryCode: "AU" },
    { code: "WA", name: "Western Australia", countryCode: "AU" },
    { code: "SA", name: "South Australia", countryCode: "AU" },
    { code: "TAS", name: "Tasmania", countryCode: "AU" },
    { code: "ACT", name: "Australian Capital Territory", countryCode: "AU" },
    { code: "NT", name: "Northern Territory", countryCode: "AU" },
  ],
  "DE": [
    { code: "BW", name: "Baden-W\u00fcrttemberg", countryCode: "DE" },
    { code: "BY", name: "Bavaria", countryCode: "DE" },
    { code: "BE", name: "Berlin", countryCode: "DE" },
    { code: "BB", name: "Brandenburg", countryCode: "DE" },
    { code: "HB", name: "Bremen", countryCode: "DE" },
    { code: "HH", name: "Hamburg", countryCode: "DE" },
    { code: "HE", name: "Hesse", countryCode: "DE" },
    { code: "MV", name: "Mecklenburg-Vorpommern", countryCode: "DE" },
    { code: "NI", name: "Lower Saxony", countryCode: "DE" },
    { code: "NW", name: "North Rhine-Westphalia", countryCode: "DE" },
    { code: "RP", name: "Rhineland-Palatinate", countryCode: "DE" },
    { code: "SL", name: "Saarland", countryCode: "DE" },
    { code: "SN", name: "Saxony", countryCode: "DE" },
    { code: "ST", name: "Saxony-Anhalt", countryCode: "DE" },
    { code: "SH", name: "Schleswig-Holstein", countryCode: "DE" },
    { code: "TH", name: "Thuringia", countryCode: "DE" },
  ],
  "FR": [
    { code: "IDF", name: "\u00cele-de-France", countryCode: "FR" },
    { code: "ARA", name: "Auvergne-Rh\u00f4ne-Alpes", countryCode: "FR" },
    { code: "PAC", name: "Provence-Alpes-C\u00f4te d'Azur", countryCode: "FR" },
    { code: "OCC", name: "Occitanie", countryCode: "FR" },
    { code: "NAQ", name: "Nouvelle-Aquitaine", countryCode: "FR" },
    { code: "HDF", name: "Hauts-de-France", countryCode: "FR" },
    { code: "GES", name: "Grand Est", countryCode: "FR" },
    { code: "BRE", name: "Brittany", countryCode: "FR" },
    { code: "PDL", name: "Pays de la Loire", countryCode: "FR" },
    { code: "NOR", name: "Normandy", countryCode: "FR" },
    { code: "BFC", name: "Bourgogne-Franche-Comt\u00e9", countryCode: "FR" },
    { code: "CVL", name: "Centre-Val de Loire", countryCode: "FR" },
    { code: "COR", name: "Corsica", countryCode: "FR" },
  ],
  "AE": [
    { code: "AZ", name: "Abu Dhabi", countryCode: "AE" },
    { code: "DU", name: "Dubai", countryCode: "AE" },
    { code: "SH", name: "Sharjah", countryCode: "AE" },
    { code: "AJ", name: "Ajman", countryCode: "AE" },
    { code: "UQ", name: "Umm Al Quwain", countryCode: "AE" },
    { code: "RK", name: "Ras Al Khaimah", countryCode: "AE" },
    { code: "FU", name: "Fujairah", countryCode: "AE" },
  ],
  "SG": [
    { code: "CR", name: "Central Region", countryCode: "SG" },
    { code: "ER", name: "East Region", countryCode: "SG" },
    { code: "NR", name: "North Region", countryCode: "SG" },
    { code: "NER", name: "North-East Region", countryCode: "SG" },
    { code: "WR", name: "West Region", countryCode: "SG" },
  ],
  "BR": [
    { code: "SP", name: "S\u00e3o Paulo", countryCode: "BR" },
    { code: "RJ", name: "Rio de Janeiro", countryCode: "BR" },
    { code: "MG", name: "Minas Gerais", countryCode: "BR" },
    { code: "BA", name: "Bahia", countryCode: "BR" },
    { code: "PR", name: "Paran\u00e1", countryCode: "BR" },
    { code: "RS", name: "Rio Grande do Sul", countryCode: "BR" },
    { code: "PE", name: "Pernambuco", countryCode: "BR" },
    { code: "CE", name: "Cear\u00e1", countryCode: "BR" },
    { code: "DF", name: "Distrito Federal", countryCode: "BR" },
    { code: "SC", name: "Santa Catarina", countryCode: "BR" },
    { code: "GO", name: "Goi\u00e1s", countryCode: "BR" },
  ],
  "JP": [
    { code: "TK", name: "Tokyo", countryCode: "JP" },
    { code: "KN", name: "Kanagawa", countryCode: "JP" },
    { code: "OS", name: "Osaka", countryCode: "JP" },
    { code: "AIC", name: "Aichi", countryCode: "JP" },
    { code: "HK", name: "Hokkaido", countryCode: "JP" },
    { code: "FK", name: "Fukuoka", countryCode: "JP" },
    { code: "HY", name: "Hyogo", countryCode: "JP" },
    { code: "KY", name: "Kyoto", countryCode: "JP" },
    { code: "SZ", name: "Shizuoka", countryCode: "JP" },
    { code: "CB", name: "Chiba", countryCode: "JP" },
    { code: "ST", name: "Saitama", countryCode: "JP" },
    { code: "HG", name: "Hiroshima", countryCode: "JP" },
  ],
  "CN": [
    { code: "BJ", name: "Beijing", countryCode: "CN" },
    { code: "SH", name: "Shanghai", countryCode: "CN" },
    { code: "GD", name: "Guangdong", countryCode: "CN" },
    { code: "ZJ", name: "Zhejiang", countryCode: "CN" },
    { code: "JS", name: "Jiangsu", countryCode: "CN" },
    { code: "SC", name: "Sichuan", countryCode: "CN" },
    { code: "HB", name: "Hubei", countryCode: "CN" },
    { code: "SD", name: "Shandong", countryCode: "CN" },
    { code: "CQ", name: "Chongqing", countryCode: "CN" },
    { code: "SN", name: "Shaanxi", countryCode: "CN" },
  ],
  "MX": [
    { code: "CDMX", name: "Ciudad de M\u00e9xico", countryCode: "MX" },
    { code: "JAL", name: "Jalisco", countryCode: "MX" },
    { code: "NL", name: "Nuevo Le\u00f3n", countryCode: "MX" },
    { code: "MEX", name: "Estado de M\u00e9xico", countryCode: "MX" },
    { code: "PUE", name: "Puebla", countryCode: "MX" },
    { code: "GUA", name: "Guanajuato", countryCode: "MX" },
    { code: "BC", name: "Baja California", countryCode: "MX" },
    { code: "YUC", name: "Yucat\u00e1n", countryCode: "MX" },
    { code: "QRO", name: "Quer\u00e9taro", countryCode: "MX" },
  ],
  "ES": [
    { code: "MD", name: "Madrid", countryCode: "ES" },
    { code: "CT", name: "Catalonia", countryCode: "ES" },
    { code: "AN", name: "Andalusia", countryCode: "ES" },
    { code: "VC", name: "Valencian Community", countryCode: "ES" },
    { code: "GA", name: "Galicia", countryCode: "ES" },
    { code: "PV", name: "Basque Country", countryCode: "ES" },
    { code: "CL", name: "Castile and Le\u00f3n", countryCode: "ES" },
    { code: "AR", name: "Aragon", countryCode: "ES" },
    { code: "IB", name: "Balearic Islands", countryCode: "ES" },
    { code: "CN", name: "Canary Islands", countryCode: "ES" },
  ],
  "IT": [
    { code: "LAZ", name: "Lazio", countryCode: "IT" },
    { code: "LOM", name: "Lombardy", countryCode: "IT" },
    { code: "CAM", name: "Campania", countryCode: "IT" },
    { code: "VEN", name: "Veneto", countryCode: "IT" },
    { code: "PIE", name: "Piedmont", countryCode: "IT" },
    { code: "EMI", name: "Emilia-Romagna", countryCode: "IT" },
    { code: "TOS", name: "Tuscany", countryCode: "IT" },
    { code: "SIC", name: "Sicily", countryCode: "IT" },
    { code: "PUG", name: "Apulia", countryCode: "IT" },
    { code: "LIG", name: "Liguria", countryCode: "IT" },
  ],
  "NL": [
    { code: "NH", name: "North Holland", countryCode: "NL" },
    { code: "ZH", name: "South Holland", countryCode: "NL" },
    { code: "UT", name: "Utrecht", countryCode: "NL" },
    { code: "NB", name: "North Brabant", countryCode: "NL" },
    { code: "GE", name: "Gelderland", countryCode: "NL" },
    { code: "OV", name: "Overijssel", countryCode: "NL" },
    { code: "LI", name: "Limburg", countryCode: "NL" },
    { code: "GR", name: "Groningen", countryCode: "NL" },
    { code: "FR", name: "Friesland", countryCode: "NL" },
    { code: "DR", name: "Drenthe", countryCode: "NL" },
    { code: "ZE", name: "Zeeland", countryCode: "NL" },
    { code: "FL", name: "Flevoland", countryCode: "NL" },
  ],
  "CH": [
    { code: "ZH", name: "Zurich", countryCode: "CH" },
    { code: "GE", name: "Geneva", countryCode: "CH" },
    { code: "BE", name: "Bern", countryCode: "CH" },
    { code: "BS", name: "Basel-Stadt", countryCode: "CH" },
    { code: "VD", name: "Vaud", countryCode: "CH" },
    { code: "TI", name: "Ticino", countryCode: "CH" },
    { code: "LU", name: "Lucerne", countryCode: "CH" },
    { code: "SG", name: "St. Gallen", countryCode: "CH" },
  ],
  "IE": [
    { code: "D", name: "Dublin", countryCode: "IE" },
    { code: "C", name: "Cork", countryCode: "IE" },
    { code: "G", name: "Galway", countryCode: "IE" },
    { code: "L", name: "Limerick", countryCode: "IE" },
    { code: "W", name: "Waterford", countryCode: "IE" },
    { code: "LH", name: "Louth", countryCode: "IE" },
    { code: "MH", name: "Meath", countryCode: "IE" },
    { code: "WW", name: "Wicklow", countryCode: "IE" },
  ],
  "NZ": [
    { code: "AKL", name: "Auckland", countryCode: "NZ" },
    { code: "WGN", name: "Wellington", countryCode: "NZ" },
    { code: "CAN", name: "Canterbury", countryCode: "NZ" },
    { code: "WKO", name: "Waikato", countryCode: "NZ" },
    { code: "BOP", name: "Bay of Plenty", countryCode: "NZ" },
    { code: "OTA", name: "Otago", countryCode: "NZ" },
    { code: "MWT", name: "Manawatu-Wanganui", countryCode: "NZ" },
    { code: "HB", name: "Hawke's Bay", countryCode: "NZ" },
    { code: "TAS", name: "Tasman / Nelson", countryCode: "NZ" },
    { code: "SOUT", name: "Southland", countryCode: "NZ" },
  ],
  "ZA": [
    { code: "GP", name: "Gauteng", countryCode: "ZA" },
    { code: "WC", name: "Western Cape", countryCode: "ZA" },
    { code: "KZN", name: "KwaZulu-Natal", countryCode: "ZA" },
    { code: "EC", name: "Eastern Cape", countryCode: "ZA" },
    { code: "FS", name: "Free State", countryCode: "ZA" },
    { code: "MP", name: "Mpumalanga", countryCode: "ZA" },
    { code: "LP", name: "Limpopo", countryCode: "ZA" },
    { code: "NW", name: "North West", countryCode: "ZA" },
    { code: "NC", name: "Northern Cape", countryCode: "ZA" },
  ],
  "SA": [
    { code: "RI", name: "Riyadh", countryCode: "SA" },
    { code: "MK", name: "Makkah", countryCode: "SA" },
    { code: "EP", name: "Eastern Province", countryCode: "SA" },
    { code: "MD", name: "Madinah", countryCode: "SA" },
    { code: "AS", name: "Asir", countryCode: "SA" },
    { code: "TB", name: "Tabuk", countryCode: "SA" },
    { code: "QS", name: "Al-Qassim", countryCode: "SA" },
    { code: "HA", name: "Hail", countryCode: "SA" },
    { code: "JA", name: "Jazan", countryCode: "SA" },
    { code: "NJ", name: "Najran", countryCode: "SA" },
  ],
  "PK": [
    { code: "PB", name: "Punjab", countryCode: "PK" },
    { code: "SD", name: "Sindh", countryCode: "PK" },
    { code: "KP", name: "Khyber Pakhtunkhwa", countryCode: "PK" },
    { code: "BA", name: "Balochistan", countryCode: "PK" },
    { code: "IS", name: "Islamabad Capital Territory", countryCode: "PK" },
  ],
  "BD": [
    { code: "DH", name: "Dhaka", countryCode: "BD" },
    { code: "CH", name: "Chattogram", countryCode: "BD" },
    { code: "RJ", name: "Rajshahi", countryCode: "BD" },
    { code: "KH", name: "Khulna", countryCode: "BD" },
    { code: "SY", name: "Sylhet", countryCode: "BD" },
    { code: "BR", name: "Barishal", countryCode: "BD" },
    { code: "RP", name: "Rangpur", countryCode: "BD" },
    { code: "MY", name: "Mymensingh", countryCode: "BD" },
  ],
  "NG": [
    { code: "LA", name: "Lagos", countryCode: "NG" },
    { code: "FC", name: "Federal Capital Territory", countryCode: "NG" },
    { code: "KN", name: "Kano", countryCode: "NG" },
    { code: "RV", name: "Rivers", countryCode: "NG" },
    { code: "OY", name: "Oyo", countryCode: "NG" },
    { code: "KD", name: "Kaduna", countryCode: "NG" },
    { code: "ED", name: "Edo", countryCode: "NG" },
    { code: "EN", name: "Enugu", countryCode: "NG" },
    { code: "OG", name: "Ogun", countryCode: "NG" },
    { code: "AN", name: "Anambra", countryCode: "NG" },
  ],
  "KE": [
    { code: "NRB", name: "Nairobi", countryCode: "KE" },
    { code: "MSA", name: "Mombasa", countryCode: "KE" },
    { code: "KSM", name: "Kisumu", countryCode: "KE" },
    { code: "NKU", name: "Nakuru", countryCode: "KE" },
    { code: "ELD", name: "Uasin Gishu", countryCode: "KE" },
    { code: "KLI", name: "Kilifi", countryCode: "KE" },
  ],
  "PH": [
    { code: "NCR", name: "National Capital Region", countryCode: "PH" },
    { code: "CEB", name: "Cebu", countryCode: "PH" },
    { code: "DAV", name: "Davao del Sur", countryCode: "PH" },
    { code: "ILO", name: "Iloilo", countryCode: "PH" },
    { code: "PAM", name: "Pampanga", countryCode: "PH" },
    { code: "CAV", name: "Cavite", countryCode: "PH" },
    { code: "LAG", name: "Laguna", countryCode: "PH" },
    { code: "RIZ", name: "Rizal", countryCode: "PH" },
  ],
  "ID": [
    { code: "JK", name: "Jakarta", countryCode: "ID" },
    { code: "JB", name: "West Java", countryCode: "ID" },
    { code: "JT", name: "Central Java", countryCode: "ID" },
    { code: "JI", name: "East Java", countryCode: "ID" },
    { code: "BA", name: "Bali", countryCode: "ID" },
    { code: "SU", name: "North Sumatra", countryCode: "ID" },
    { code: "SN", name: "South Sumatra", countryCode: "ID" },
  ],
  "MY": [
    { code: "KUL", name: "Kuala Lumpur", countryCode: "MY" },
    { code: "SGR", name: "Selangor", countryCode: "MY" },
    { code: "PNG", name: "Penang", countryCode: "MY" },
    { code: "JHR", name: "Johor", countryCode: "MY" },
    { code: "SBH", name: "Sabah", countryCode: "MY" },
    { code: "SWK", name: "Sarawak", countryCode: "MY" },
    { code: "PRK", name: "Perak", countryCode: "MY" },
    { code: "MLK", name: "Melaka", countryCode: "MY" },
    { code: "PJY", name: "Putrajaya", countryCode: "MY" },
  ],
  "TH": [
    { code: "BKK", name: "Bangkok", countryCode: "TH" },
    { code: "CNX", name: "Chiang Mai", countryCode: "TH" },
    { code: "HKT", name: "Phuket", countryCode: "TH" },
    { code: "CBI", name: "Chonburi", countryCode: "TH" },
    { code: "NMA", name: "Nakhon Ratchasima", countryCode: "TH" },
    { code: "NBI", name: "Nonthaburi", countryCode: "TH" },
    { code: "SPK", name: "Samut Prakan", countryCode: "TH" },
    { code: "SNI", name: "Surat Thani", countryCode: "TH" },
  ],
  "VN": [
    { code: "HN", name: "Hanoi", countryCode: "VN" },
    { code: "SG", name: "Ho Chi Minh City", countryCode: "VN" },
    { code: "DN", name: "Da Nang", countryCode: "VN" },
    { code: "HP", name: "Hai Phong", countryCode: "VN" },
    { code: "CT", name: "Can Tho", countryCode: "VN" },
    { code: "BD", name: "Binh Duong", countryCode: "VN" },
    { code: "DNA", name: "Dong Nai", countryCode: "VN" },
    { code: "KH", name: "Khanh Hoa", countryCode: "VN" },
  ],
}

/**
 * Flat array of all states across all configured countries.
 */
export const ALL_STATES: readonly State[] = Object.values(STATES_BY_COUNTRY).flat()

/**
 * City names mapped by Country Code and State Code:
 * CITIES_BY_STATE[countryCode][stateCode] = ['City 1', 'City 2', ...]
 */
export const CITIES_BY_STATE: Record<string, Record<string, readonly string[]>> = {
  "US": {
    "AL": ["Birmingham", "Montgomery", "Mobile", "Huntsville", "Tuscaloosa", "Hoover", "Dothan", "Auburn", "Decatur", "Madison"],
    "AK": ["Anchorage", "Fairbanks", "Juneau", "Sitka", "Ketchikan", "Wasilla", "Kenai", "Kodiak", "Bethel", "Palmer"],
    "AZ": ["Phoenix", "Tucson", "Mesa", "Chandler", "Scottsdale", "Glendale", "Gilbert", "Tempe", "Peoria", "Surprise"],
    "AR": ["Little Rock", "Fort Smith", "Fayetteville", "Springdale", "Jonesboro", "North Little Rock", "Conway", "Rogers", "Bentonville", "Pine Bluff"],
    "CA": ["Los Angeles", "San Diego", "San Jose", "San Francisco", "Fresno", "Sacramento", "Long Beach", "Oakland", "Bakersfield", "Anaheim", "Santa Ana", "Riverside", "Irvine", "Stockton", "Chula Vista"],
    "CO": ["Denver", "Colorado Springs", "Aurora", "Fort Collins", "Lakewood", "Thornton", "Arvada", "Westminster", "Pueblo", "Boulder", "Greeley", "Longmont"],
    "CT": ["Bridgeport", "New Haven", "Stamford", "Hartford", "Waterbury", "Norwalk", "Danbury", "New Britain", "West Hartford", "Greenwich"],
    "DE": ["Wilmington", "Dover", "Newark", "Middletown", "Smyrna", "Milford", "Seaford", "Georgetown", "Elsmere", "New Castle"],
    "FL": ["Jacksonville", "Miami", "Tampa", "Orlando", "St. Petersburg", "Hialeah", "Tallahassee", "Fort Lauderdale", "Cape Coral", "Pembroke Pines", "Hollywood", "Gainesville"],
    "GA": ["Atlanta", "Augusta", "Columbus", "Macon", "Savannah", "Athens", "Sandy Springs", "Roswell", "Johns Creek", "Albany", "Warner Robins", "Alpharetta"],
    "HI": ["Honolulu", "Pearl City", "Hilo", "Kailua", "Waipahu", "Kaneohe", "Mililani Town", "Kahului", "Ewa Gentry", "Kihei"],
    "ID": ["Boise", "Meridian", "Nampa", "Idaho Falls", "Caldwell", "Pocatello", "Coeur d'Alene", "Twin Falls", "Post Falls", "Lewiston"],
    "IL": ["Chicago", "Aurora", "Naperville", "Joliet", "Rockford", "Springfield", "Elgin", "Peoria", "Champaign", "Waukegan", "Cicero", "Bloomington"],
    "IN": ["Indianapolis", "Fort Wayne", "Evansville", "South Bend", "Carmel", "Fishers", "Bloomington", "Hammond", "Gary", "Lafayette", "Muncie", "Terre Haute"],
    "IA": ["Des Moines", "Cedar Rapids", "Davenport", "Sioux City", "Iowa City", "Waterloo", "Ames", "West Des Moines", "Council Bluffs", "Dubuque"],
    "KS": ["Wichita", "Overland Park", "Kansas City", "Olathe", "Topeka", "Lawrence", "Shawnee", "Manhattan", "Lenexa", "Salina"],
    "KY": ["Louisville", "Lexington", "Bowling Green", "Owensboro", "Covington", "Richmond", "Georgetown", "Florence", "Hopkinsville", "Nicholasville"],
    "LA": ["New Orleans", "Baton Rouge", "Shreveport", "Lafayette", "Lake Charles", "Kenner", "Bossier City", "Monroe", "Alexandria", "Houma"],
    "ME": ["Portland", "Lewiston", "Bangor", "South Portland", "Auburn", "Biddeford", "Sanford", "Saco", "Westbrook", "Augusta"],
    "MD": ["Baltimore", "Frederick", "Rockville", "Gaithersburg", "Bowie", "Hagerstown", "Annapolis", "College Park", "Salisbury", "Laurel"],
    "MA": ["Boston", "Worcester", "Springfield", "Cambridge", "Lowell", "Brockton", "Quincy", "Lynn", "New Bedford", "Fall River", "Newton", "Somerville"],
    "MI": ["Detroit", "Grand Rapids", "Warren", "Sterling Heights", "Ann Arbor", "Lansing", "Flint", "Dearborn", "Livonia", "Troy", "Westland", "Farmington Hills"],
    "MN": ["Minneapolis", "Saint Paul", "Rochester", "Bloomington", "Duluth", "Brooklyn Park", "Plymouth", "Woodbury", "Lakeville", "St. Cloud", "Eagan", "Burnsville"],
    "MS": ["Jackson", "Gulfport", "Southaven", "Hattiesburg", "Biloxi", "Meridian", "Tupelo", "Olive Branch", "Greenville", "Horn Lake"],
    "MO": ["Kansas City", "Saint Louis", "Springfield", "Columbia", "Independence", "Lee's Summit", "O'Fallon", "St. Joseph", "St. Charles", "St. Peters"],
    "MT": ["Billings", "Missoula", "Great Falls", "Bozeman", "Butte", "Helena", "Kalispell", "Havre", "Anaconda", "Miles City"],
    "NE": ["Omaha", "Lincoln", "Bellevue", "Grand Island", "Kearney", "Fremont", "Hastings", "Norfolk", "North Platte", "Columbus"],
    "NV": ["Las Vegas", "Henderson", "Reno", "North Las Vegas", "Sparks", "Carson City", "Fernley", "Elko", "Mesquite", "Boulder City"],
    "NH": ["Manchester", "Nashua", "Concord", "Dover", "Rochester", "Keene", "Portsmouth", "Laconia", "Lebanon", "Claremont"],
    "NJ": ["Newark", "Jersey City", "Paterson", "Elizabeth", "Edison", "Woodbridge", "Lakewood", "Toms River", "Hamilton", "Trenton", "Clifton", "Camden"],
    "NM": ["Albuquerque", "Las Cruces", "Rio Rancho", "Santa Fe", "Roswell", "Farmington", "Clovis", "Hobbs", "Alamogordo", "Carlsbad"],
    "NY": ["New York City", "Buffalo", "Rochester", "Yonkers", "Syracuse", "Albany", "New Rochelle", "Mount Vernon", "Schenectady", "Utica", "White Plains", "Hempstead"],
    "NC": ["Charlotte", "Raleigh", "Greensboro", "Durham", "Winston-Salem", "Fayetteville", "Cary", "Wilmington", "High Point", "Concord", "Asheville", "Gastonia"],
    "ND": ["Fargo", "Bismarck", "Grand Forks", "Minot", "West Fargo", "Williston", "Dickinson", "Mandan", "Jamestown", "Wahpeton"],
    "OH": ["Columbus", "Cleveland", "Cincinnati", "Toledo", "Akron", "Dayton", "Parma", "Canton", "Youngstown", "Lorain", "Hamilton", "Springfield"],
    "OK": ["Oklahoma City", "Tulsa", "Norman", "Broken Arrow", "Edmond", "Lawton", "Moore", "Midwest City", "Enid", "Stillwater"],
    "OR": ["Portland", "Salem", "Eugene", "Gresham", "Hillsboro", "Beaverton", "Bend", "Medford", "Springfield", "Corvallis", "Albany", "Tigard"],
    "PA": ["Philadelphia", "Pittsburgh", "Allentown", "Reading", "Erie", "Upper Darby", "Scranton", "Bethlehem", "Lancaster", "Harrisburg", "York", "Wilkes-Barre"],
    "RI": ["Providence", "Warwick", "Cranston", "Pawtucket", "East Providence", "Woonsocket", "Coventry", "Cumberland", "North Providence", "South Kingstown"],
    "SC": ["Charleston", "Columbia", "North Charleston", "Mount Pleasant", "Rock Hill", "Greenville", "Summerville", "Goose Creek", "Sumter", "Florence", "Spartanburg"],
    "SD": ["Sioux Falls", "Rapid City", "Aberdeen", "Brookings", "Watertown", "Mitchell", "Yankton", "Pierre", "Huron", "Spearfish"],
    "TN": ["Nashville", "Memphis", "Knoxville", "Chattanooga", "Clarksville", "Murfreesboro", "Franklin", "Johnson City", "Jackson", "Hendersonville", "Kingsport"],
    "TX": ["Houston", "San Antonio", "Dallas", "Austin", "Fort Worth", "El Paso", "Arlington", "Corpus Christi", "Plano", "Lubbock", "Irving", "Laredo", "Garland", "Frisco", "McKinney"],
    "UT": ["Salt Lake City", "West Valley City", "Provo", "West Jordan", "Orem", "Sandy", "St. George", "Ogden", "Layton", "South Jordan", "Lehi", "Millcreek"],
    "VT": ["Burlington", "South Burlington", "Rutland", "Barre", "Montpelier", "Winooski", "St. Albans", "Newport", "Vergennes"],
    "VA": ["Virginia Beach", "Norfolk", "Chesapeake", "Richmond", "Newport News", "Alexandria", "Hampton", "Roanoke", "Portsmouth", "Suffolk", "Lynchburg"],
    "WA": ["Seattle", "Spokane", "Tacoma", "Vancouver", "Bellevue", "Kent", "Everett", "Renton", "Spokane Valley", "Federal Way", "Yakima", "Bellingham", "Kirkland"],
    "WV": ["Charleston", "Huntington", "Morgantown", "Parkersburg", "Wheeling", "Weirton", "Fairmont", "Martinsburg", "Beckley", "Clarksburg"],
    "WI": ["Milwaukee", "Madison", "Green Bay", "Kenosha", "Racine", "Appleton", "Waukesha", "Eau Claire", "Oshkosh", "Janesville", "West Allis", "La Crosse"],
    "WY": ["Cheyenne", "Casper", "Laramie", "Gillette", "Rock Springs", "Sheridan", "Green River", "Evanston", "Riverton", "Jackson"],
    "DC": ["Washington"],
    "PR": ["San Juan", "Bayamon", "Carolina", "Ponce", "Caguas", "Guaynabo", "Mayaguez", "Trujillo Alto", "Arecibo", "Fajardo"],
  },
  "IN": {
    "AP": ["Visakhapatnam", "Vijayawada", "Guntur", "Nellore", "Kurnool", "Kakinada", "Rajahmundry", "Tirupati", "Anantapur", "Kadapa", "Eluru", "Ongole"],
    "AR": ["Itanagar", "Naharlagun", "Pasighat", "Tawang", "Ziro", "Bomdila", "Tezu", "Along"],
    "AS": ["Guwahati", "Silchar", "Dibrugarh", "Jorhat", "Nagaon", "Tinsukia", "Tezpur", "Bongaigaon", "Sivasagar"],
    "BR": ["Patna", "Gaya", "Bhagalpur", "Muzaffarpur", "Purnia", "Darbhanga", "Bihar Sharif", "Arrah", "Begusarai", "Katihar", "Munger", "Chhapra"],
    "CG": ["Raipur", "Bhilai", "Bilaspur", "Korba", "Rajnandgaon", "Durg", "Jagdalpur", "Ambikapur", "Raigarh"],
    "GA": ["Panaji", "Margao", "Vasco da Gama", "Mapusa", "Ponda", "Bicholim", "Curchorem", "Canacona"],
    "GJ": ["Ahmedabad", "Surat", "Vadodara", "Rajkot", "Bhavnagar", "Jamnagar", "Gandhinagar", "Junagadh", "Anand", "Navsari", "Bharuch", "Morbi", "Mehsana"],
    "HR": ["Gurugram", "Faridabad", "Panipat", "Ambala", "Yamunanagar", "Rohtak", "Hisar", "Karnal", "Sonipat", "Panchkula", "Bhiwani", "Sirsa"],
    "HP": ["Shimla", "Dharamshala", "Solan", "Mandi", "Kullu", "Manali", "Baddi", "Nahan", "Una", "Hamirpur"],
    "JH": ["Ranchi", "Jamshedpur", "Dhanbad", "Bokaro Steel City", "Deoghar", "Hazaribagh", "Giridih", "Ramgarh", "Medininagar"],
    "KA": ["Bengaluru", "Mysuru", "Hubballi-Dharwad", "Mangaluru", "Belagavi", "Kalaburagi", "Davanagere", "Ballari", "Vijayapura", "Shivamogga", "Tumakuru", "Udupi", "Bidar"],
    "KL": ["Thiruvananthapuram", "Kochi", "Kozhikode", "Kollam", "Thrissur", "Kannur", "Alappuzha", "Palakkad", "Kottayam", "Malappuram", "Kasaragod"],
    "MP": ["Indore", "Bhopal", "Jabalpur", "Gwalior", "Ujjain", "Sagar", "Dewas", "Satna", "Ratlam", "Rewa", "Murwara (Katni)", "Singrauli"],
    "MH": ["Mumbai", "Pune", "Nagpur", "Thane", "Nashik", "Kalyan-Dombivli", "Vasai-Virar", "Chhatrapati Sambhajinagar", "Navi Mumbai", "Solapur", "Mira-Bhayandar", "Kolhapur", "Amravati", "Nanded"],
    "MN": ["Imphal", "Churachandpur", "Thoubal", "Kakching", "Ukhrul", "Senapati"],
    "ML": ["Shillong", "Tura", "Jowai", "Nongstoin", "Williamnagar", "Baghmara"],
    "MZ": ["Aizawl", "Lunglei", "Champhai", "Serchhip", "Kolasib", "Lawngtlai"],
    "NL": ["Kohima", "Dimapur", "Mokokchung", "Tuensang", "Wokha", "Zunheboto"],
    "OD": ["Bhubaneswar", "Cuttack", "Rourkela", "Berhampur", "Sambalpur", "Puri", "Balasore", "Bhadrak", "Baripada", "Jharsuguda"],
    "PB": ["Ludhiana", "Amritsar", "Jalandhar", "Patiala", "Bathinda", "Mohali", "Pathankot", "Hoshiarpur", "Batala", "Moga", "Abohar"],
    "RJ": ["Jaipur", "Jodhpur", "Kota", "Bikaner", "Ajmer", "Udaipur", "Bhilwara", "Alwar", "Sikar", "Bharatpur", "Pali", "Sri Ganganagar"],
    "SK": ["Gangtok", "Namchi", "Geyzing", "Mangan", "Rangpo", "Jorethang"],
    "TN": ["Chennai", "Coimbatore", "Madurai", "Tiruchirappalli", "Salem", "Tirunelveli", "Tiruppur", "Vellore", "Erode", "Thoothukudi", "Dindigul", "Thanjavur", "Nagercoil"],
    "TS": ["Hyderabad", "Warangal", "Nizamabad", "Karimnagar", "Ramagundam", "Khammam", "Mahbubnagar", "Nalgonda", "Adilabad", "Suryapet", "Miryalaguda"],
    "TR": ["Agartala", "Dharmanagar", "Udaipur", "Kailashahar", "Belonia", "Khowai"],
    "UP": ["Lucknow", "Kanpur", "Varanasi", "Agra", "Prayagraj", "Ghaziabad", "Noida", "Greater Noida", "Meerut", "Bareilly", "Aligarh", "Moradabad", "Saharanpur", "Gorakhpur", "Jhansi", "Mathura", "Ayodhya"],
    "UK": ["Dehradun", "Haridwar", "Roorkee", "Haldwani", "Rudrapur", "Rishikesh", "Nainital", "Kashipur", "Pithoragarh"],
    "WB": ["Kolkata", "Howrah", "Durgapur", "Asansol", "Siliguri", "Bardhaman", "Malda", "Kharagpur", "Habra", "Haldia", "Shantipur", "Darjeeling"],
    "AN": ["Port Blair", "Diglipur", "Garacharma", "Car Nicobar"],
    "CH": ["Chandigarh"],
    "DH": ["Daman", "Diu", "Silvassa"],
    "DL": ["New Delhi", "North Delhi", "South Delhi", "East Delhi", "West Delhi", "Central Delhi", "Dwarka", "Rohini", "Saket", "Connaught Place"],
    "JK": ["Srinagar", "Jammu", "Anantnag", "Baramulla", "Kathua", "Udhampur", "Sopore", "Punch"],
    "LA": ["Leh", "Kargil"],
    "LD": ["Kavaratti", "Agatti", "Andrott", "Amini"],
    "PY": ["Puducherry", "Karaikal", "Mahe", "Yanam"],
  },
  "CA": {
    "AB": ["Calgary", "Edmonton", "Red Deer", "Lethbridge", "St. Albert", "Medicine Hat", "Grande Prairie", "Airdrie", "Spruce Grove", "Leduc"],
    "BC": ["Vancouver", "Surrey", "Burnaby", "Richmond", "Abbotsford", "Coquitlam", "Kelowna", "Victoria", "Nanaimo", "Kamloops", "Chilliwack", "Prince George"],
    "MB": ["Winnipeg", "Brandon", "Steinbach", "Thompson", "Portage la Prairie", "Winkler", "Selkirk", "Morden"],
    "NB": ["Moncton", "Saint John", "Fredericton", "Dieppe", "Miramichi", "Edmundston", "Bathurst", "Campbellton"],
    "NL": ["St. John's", "Conception Bay South", "Mount Pearl", "Corner Brook", "Grand Falls-Windsor", "Paradise", "Gander"],
    "NS": ["Halifax", "Sydney", "Dartmouth", "Truro", "New Glasgow", "Glace Bay", "Kentville", "Amherst"],
    "ON": ["Toronto", "Ottawa", "Mississauga", "Brampton", "Hamilton", "London", "Markham", "Vaughan", "Kitchener", "Windsor", "Burlington", "Sudbury", "Oshawa", "Barrie", "Kingston", "Guelph"],
    "PE": ["Charlottetown", "Summerside", "Stratford", "Cornwall", "Montague"],
    "QC": ["Montreal", "Quebec City", "Laval", "Gatineau", "Longueuil", "Sherbrooke", "Saguenay", "Levis", "Trois-Rivieres", "Terrebonne", "Saint-Jean-sur-Richelieu"],
    "SK": ["Saskatoon", "Regina", "Prince Albert", "Moose Jaw", "Swift Current", "Yorkton", "North Battleford", "Estevan"],
    "NT": ["Yellowknife", "Hay River", "Inuvik", "Fort Smith"],
    "NU": ["Iqaluit", "Rankin Inlet", "Arviat", "Baker Lake"],
    "YT": ["Whitehorse", "Dawson City", "Watson Lake"],
  },
  "GB": {
    "ENG": ["London", "Birmingham", "Manchester", "Leeds", "Liverpool", "Sheffield", "Bristol", "Newcastle upon Tyne", "Nottingham", "Leicester", "Southampton", "Portsmouth", "Oxford", "Cambridge", "Brighton", "Reading"],
    "SCT": ["Glasgow", "Edinburgh", "Aberdeen", "Dundee", "Inverness", "Stirling", "Perth", "Paisley", "East Kilbride", "Dunfermline"],
    "WLS": ["Cardiff", "Swansea", "Newport", "Wrexham", "Barry", "Neath", "Cwmbran", "Bridgend", "Llanelli"],
    "NIR": ["Belfast", "Derry (Londonderry)", "Lisburn", "Newry", "Armagh", "Bangor", "Craigavon", "Newtownabbey", "Carrickfergus"],
  },
  "AU": {
    "NSW": ["Sydney", "Newcastle", "Central Coast", "Wollongong", "Maitland", "Tweed Heads", "Wagga Wagga", "Albury", "Coffs Harbour", "Port Macquarie", "Tamworth", "Orange"],
    "VIC": ["Melbourne", "Geelong", "Ballarat", "Bendigo", "Shepparton", "Mildura", "Warrnambool", "Traralgon", "Wangaratta", "Wodonga"],
    "QLD": ["Brisbane", "Gold Coast", "Sunshine Coast", "Townsville", "Cairns", "Toowoomba", "Mackay", "Rockhampton", "Bundaberg", "Hervey Bay", "Gladstone"],
    "WA": ["Perth", "Bunbury", "Geraldton", "Kalgoorlie", "Albany", "Busselton", "Mandurah", "Karratha", "Broome", "Port Hedland"],
    "SA": ["Adelaide", "Mount Gambier", "Whyalla", "Gawler", "Port Lincoln", "Port Augusta", "Murray Bridge", "Victor Harbor"],
    "TAS": ["Hobart", "Launceston", "Devonport", "Burnie", "Kingston", "Ulverstone"],
    "ACT": ["Canberra"],
    "NT": ["Darwin", "Alice Springs", "Palmerston", "Katherine", "Nhulunbuy"],
  },
  "DE": {
    "BW": ["Stuttgart", "Mannheim", "Karlsruhe", "Freiburg im Breisgau", "Heidelberg", "Ulm", "Heilbronn", "Pforzheim", "Reutlingen", "Esslingen am Neckar"],
    "BY": ["Munich", "Nuremberg", "Augsburg", "Regensburg", "Ingolstadt", "W\u00fcrzburg", "F\u00fcrth", "Erlangen", "Bamberg", "Bayreuth", "Aschaffenburg"],
    "BE": ["Berlin"],
    "BB": ["Potsdam", "Cottbus", "Brandenburg an der Havel", "Frankfurt (Oder)", "Oranienburg", "Falkensee"],
    "HB": ["Bremen", "Bremerhaven"],
    "HH": ["Hamburg"],
    "HE": ["Frankfurt am Main", "Wiesbaden", "Kassel", "Darmstadt", "Offenbach am Main", "Hanau", "Giessen", "Marburg", "Fulda"],
    "MV": ["Rostock", "Schwerin", "Neubrandenburg", "Stralsund", "Greifswald", "Wismar"],
    "NI": ["Hanover", "Braunschweig", "Oldenburg", "Osnabr\u00fcck", "Wolfsburg", "G\u00f6ttingen", "Salzgitter", "Hildesheim", "Delmenhorst", "Wilhelmshaven"],
    "NW": ["Cologne", "D\u00fcsseldorf", "Dortmund", "Essen", "Duisburg", "Bochum", "Wuppertal", "Bielefeld", "Bonn", "M\u00fcnster", "M\u00f6nchengladbach", "Gelsenkirchen", "Aachen"],
    "RP": ["Mainz", "Ludwigshafen am Rhein", "Koblenz", "Trier", "Kaiserslautern", "Worms", "Neustadt an der Weinstra\u00dfe"],
    "SL": ["Saarbr\u00fccken", "Neunkirchen", "Homburg", "V\u00f6lklingen", "Sankt Ingbert"],
    "SN": ["Leipzig", "Dresden", "Chemnitz", "Zwickau", "Plauen", "G\u00f6rlitz"],
    "ST": ["Magdeburg", "Halle (Saale)", "Dessau-Ro\u00dflau", "Lutherstadt Wittenberg", "Halberstadt"],
    "SH": ["Kiel", "L\u00fcbeck", "Flensburg", "Neum\u00fcnster", "Norderstedt", "Elmshorn"],
    "TH": ["Erfurt", "Jena", "Gera", "Weimar", "Gotha", "Eisenach", "Nordhausen"],
  },
  "FR": {
    "IDF": ["Paris", "Boulogne-Billancourt", "Saint-Denis", "Argenteuil", "Montreuil", "Nanterre", "Cr\u00e9teil", "Versailles", "Courbevoie", "Vitry-sur-Seine"],
    "ARA": ["Lyon", "Saint-\u00c9tienne", "Grenoble", "Villeurbanne", "Clermont-Ferrand", "Annecy", "Chamb\u00e9ry", "V\u00e9nissieux", "Valence"],
    "PAC": ["Marseille", "Nice", "Toulon", "Aix-en-Provence", "Avignon", "Cannes", "Antibes", "La Seyne-sur-Mer", "Hy\u00e8res"],
    "OCC": ["Toulouse", "Montpellier", "N\u00eemes", "Perpignan", "B\u00e9ziers", "Montauban", "Tarbes", "Albi", "Carcassonne"],
    "NAQ": ["Bordeaux", "Limoges", "Poitiers", "Pau", "La Rochelle", "M\u00e9rignac", "Pessac", "Bayonne", "Angoul\u00eame"],
    "HDF": ["Lille", "Amiens", "Roubaix", "Tourcoing", "Dunkirk", "Calais", "Villeneuve-d'Ascq", "Beauvais", "Valenciennes"],
    "GES": ["Strasbourg", "Reims", "Metz", "Mulhouse", "Nancy", "Colmar", "Troyes", "Thionville"],
    "BRE": ["Rennes", "Brest", "Quimper", "Lorient", "Vannes", "Saint-Malo", "Saint-Brieuc"],
    "PDL": ["Nantes", "Angers", "Le Mans", "Saint-Nazaire", "Cholet", "La Roche-sur-Yon", "Laval"],
    "NOR": ["Rouen", "Le Havre", "Caen", "Cherbourg-en-Cotentin", "\u00c9vreux", "Dieppe"],
    "BFC": ["Dijon", "Besan\u00e7on", "Belfort", "Chalon-sur-Sa\u00f4ne", "Auxerre", "Nevers", "M\u00e2con"],
    "CVL": ["Tours", "Orl\u00e9ans", "Bourges", "Blois", "Ch\u00e2teauroux", "Chartres"],
    "COR": ["Ajaccio", "Bastia", "Porto-Vecchio", "Borgo", "Corte"],
  },
  "AE": {
    "AZ": ["Abu Dhabi", "Al Ain", "Madinat Zayed", "Ruwais", "Liwa", "Ghayathi"],
    "DU": ["Dubai", "Deira", "Bur Dubai", "Jumeirah", "Business Bay", "Dubai Marina", "Downtown Dubai", "Jebel Ali"],
    "SH": ["Sharjah", "Khor Fakkan", "Kalba", "Dhaid", "Dibba Al-Hisn"],
    "AJ": ["Ajman", "Masfout", "Manama"],
    "UQ": ["Umm Al Quwain", "Falaj Al Mualla"],
    "RK": ["Ras Al Khaimah", "Al Jazirah Al Hamra", "Rams", "Digdaga"],
    "FU": ["Fujairah", "Dibba Al-Fujairah", "Al Bithnah"],
  },
  "SG": {
    "CR": ["Downtown Core", "Marina Bay", "Orchard", "Tanjong Pagar", "Bukit Merah", "Queenstown", "Novena"],
    "ER": ["Bedok", "Tampines", "Pasir Ris", "Changi", "Marine Parade"],
    "NR": ["Woodlands", "Yishun", "Sembawang", "Mandai", "Sungei Kadut"],
    "NER": ["Ang Mo Kio", "Hougang", "Punggol", "Sengkang", "Serangoon"],
    "WR": ["Jurong East", "Jurong West", "Clementi", "Bukit Batok", "Choa Chu Kang", "Tuas"],
  },
  "BR": {
    "SP": ["S\u00e3o Paulo", "Guarulhos", "Campinas", "S\u00e3o Bernardo do Campo", "Santo Andr\u00e9", "Osasco", "Sorocaba", "Ribeir\u00e3o Preto", "Santos", "S\u00e3o Jos\u00e9 dos Campos"],
    "RJ": ["Rio de Janeiro", "S\u00e3o Gon\u00e7alo", "Duque de Caxias", "Nova Igua\u00e7u", "Niter\u00f3i", "Belford Roxo", "Campos dos Goytacazes", "Petr\u00f3polis", "Volta Redonda"],
    "MG": ["Belo Horizonte", "Uberl\u00e2ndia", "Contagem", "Juiz de Fora", "Betim", "Montes Claros", "Uberaba", "Governador Valadares"],
    "BA": ["Salvador", "Feira de Santana", "Vit\u00f3ria da Conquista", "Cama\u00e7ari", "Juazeiro", "Itabuna", "Lauro de Freitas", "Ilh\u00e9us"],
    "PR": ["Curitiba", "Londrina", "Maring\u00e1", "Ponta Grossa", "Cascavel", "S\u00e3o Jos\u00e9 dos Pinhais", "Foz do Igua\u00e7u", "Colombo"],
    "RS": ["Porto Alegre", "Caxias do Sul", "Canoas", "Pelotas", "Santa Maria", "Gravata\u00ed", "Novo Hamburgo", "Viam\u00e3o"],
    "PE": ["Recife", "Jaboat\u00e3o dos Guararapes", "Olinda", "Caruaru", "Petrolina", "Paulista", "Cabo de Santo Agostinho"],
    "CE": ["Fortaleza", "Caucaia", "Juazeiro do Norte", "Maracana\u00fa", "Sobral", "Crato", "Itapipoca"],
    "DF": ["Bras\u00edlia", "Taguatinga", "Ceil\u00e2ndia", "Samambaia", "\u00c1guas Claras", "Guar\u00e1", "Gama"],
    "SC": ["Florian\u00f3polis", "Joinville", "Blumenau", "S\u00e3o Jos\u00e9", "Chapec\u00f3", "Crici\u00fama", "Itaja\u00ed", "Jaragu\u00e1 do Sul"],
    "GO": ["Goi\u00e2nia", "Aparecida de Goi\u00e2nia", "An\u00e1polis", "Rio Verde", "Luzi\u00e2nia", "\u00c1guas Lindas de Goi\u00e1s"],
  },
  "JP": {
    "TK": ["Tokyo", "Shinjuku", "Shibuya", "Minato", "Chiyoda", "Chuo", "Setagaya", "Shinagawa", "Meguro", "Koto", "Taito"],
    "KN": ["Yokohama", "Kawasaki", "Sagamihara", "Yokosuka", "Fujisawa", "Kamakura", "Odawara", "Atsugi"],
    "OS": ["Osaka", "Sakai", "Higashiosaka", "Toyonaka", "Suita", "Takatsuki", "Hirakata", "Ibaraki"],
    "AIC": ["Nagoya", "Toyota", "Toyohashi", "Okazaki", "Ichinomiya", "Kasugai", "Anjo", "Komaki"],
    "HK": ["Sapporo", "Asahikawa", "Hakodate", "Kushiro", "Obihiro", "Tomakomai", "Otaru", "Kitami"],
    "FK": ["Fukuoka", "Kitakyushu", "Kurume", "Omuta", "Iizuka", "Kasuga", "Onojo"],
    "HY": ["Kobe", "Himeji", "Nishinomiya", "Amagasaki", "Akashi", "Kakogawa", "Takarazuka", "Itami"],
    "KY": ["Kyoto", "Uji", "Kameoka", "Maizuru", "Joyo", "Nagaokakyo", "Fukuchiyama"],
    "SZ": ["Shizuoka", "Hamamatsu", "Fuji", "Numazu", "Iwata", "Yaizu", "Fujieda"],
    "CB": ["Chiba", "Funabashi", "Matsudo", "Ichikawa", "Kashiwa", "Narita", "Ichihara", "Urayasu"],
    "ST": ["Saitama", "Kawaguchi", "Kawagoe", "Tokorozawa", "Koshigaya", "Soka", "Kasukabe", "Ageo"],
    "HG": ["Hiroshima", "Fukuyama", "Kure", "Higashihiroshima", "Onomichi", "Mihara"],
  },
  "CN": {
    "BJ": ["Beijing", "Chaoyang", "Haidian", "Dongcheng", "Xicheng", "Fengtai", "Shijingshan", "Changping"],
    "SH": ["Shanghai", "Pudong", "Huangpu", "Xuhui", "Jing'an", "Minhang", "Yangpu", "Changning", "Hongkou"],
    "GD": ["Guangzhou", "Shenzhen", "Dongguan", "Foshan", "Zhongshan", "Zhuhai", "Huizhou", "Shantou", "Jiangmen", "Zhanjiang"],
    "ZJ": ["Hangzhou", "Ningbo", "Wenzhou", "Shaoxing", "Jiaxing", "Jinhua", "Taizhou", "Huzhou", "Quzhou"],
    "JS": ["Nanjing", "Suzhou", "Wuxi", "Changzhou", "Nantong", "Xuzhou", "Yangzhou", "Yancheng", "Taizhou", "Zhenjiang"],
    "SC": ["Chengdu", "Mianyang", "Nanchong", "Yibin", "Luzhou", "Deyang", "Leshan", "Dazhou"],
    "HB": ["Wuhan", "Xiangyang", "Yichang", "Jingzhou", "Huangshi", "Shiyan", "Xiaogan", "Huanggang"],
    "SD": ["Jinan", "Qingdao", "Yantai", "Weifang", "Zibo", "Linyi", "Jining", "Tai'an", "Weihai", "Dezhou"],
    "CQ": ["Chongqing", "Yuzhong", "Jiangbei", "Yubei", "Shapingba", "Jiulongpo", "Nan'an", "Wanzhou"],
    "SN": ["Xi'an", "Xianyang", "Baoji", "Weinan", "Hanzhong", "Yan'an", "Yulin", "Ankang"],
  },
  "MX": {
    "CDMX": ["Mexico City", "Cuauht\u00e9moc", "Miguel Hidalgo", "Benito Ju\u00e1rez", "Coyoac\u00e1n", "Iztapalapa", "\u00c1lvaro Obreg\u00f3n", "Tlalpan", "Gustavo A. Madero"],
    "JAL": ["Guadalajara", "Zapopan", "Tlaquepaque", "Tonal\u00e1", "Puerto Vallarta", "Tlajomulco de Z\u00fa\u00f1iga", "El Salto", "Lagos de Moreno"],
    "NL": ["Monterrey", "San Pedro Garza Garc\u00eda", "Guadalupe", "San Nicol\u00e1s de los Garza", "Apodaca", "General Escobedo", "Santa Catarina", "Ju\u00e1rez"],
    "MEX": ["Ecatepec", "Nezahualc\u00f3yotl", "Naucalpan", "Tlalnepantla", "Toluca", "Chimalhuac\u00e1n", "Cuautitl\u00e1n Izcalli", "Atizap\u00e1n de Zaragoza"],
    "PUE": ["Puebla", "Tehuac\u00e1n", "San Mart\u00edn Texmelucan", "Atlixco", "San Pedro Cholula", "San Andr\u00e9s Cholula", "Amozoc"],
    "GUA": ["Le\u00f3n", "Irapuato", "Celaya", "Salamanca", "Silao", "Guanajuato", "San Miguel de Allende", "Dolores Hidalgo"],
    "BC": ["Tijuana", "Mexicali", "Ensenada", "Tecate", "Playas de Rosarito"],
    "YUC": ["M\u00e9rida", "Kanas\u00edn", "Valladolid", "Tizim\u00edn", "Progreso", "Um\u00e1n"],
    "QRO": ["Quer\u00e9taro", "San Juan del R\u00edo", "Corregidora", "El Marqu\u00e9s", "Tequisquiapan"],
  },
  "ES": {
    "MD": ["Madrid", "M\u00f3stoles", "Alcal\u00e1 de Henares", "Fuenlabrada", "Legan\u00e9s", "Getafe", "Alcorc\u00f3n", "Torrej\u00f3n de Ardoz", "Parla", "Alcobendas"],
    "CT": ["Barcelona", "L'Hospitalet de Llobregat", "Badalona", "Terrassa", "Sabadell", "Matar\u00f3", "Santa Coloma de Gramenet", "Girona", "Tarragona", "Lleida", "Reus"],
    "AN": ["Seville", "Malaga", "Cordoba", "Granada", "Jerez de la Frontera", "Almeria", "Cadiz", "Huelva", "Marbella", "Jaen", "Dos Hermanas"],
    "VC": ["Valencia", "Alicante", "Elche", "Castellon de la Plana", "Torrevieja", "Orihuela", "Gandia", "Benidorm", "Torrent"],
    "GA": ["Vigo", "A Coru\u00f1a", "Ourense", "Lugo", "Santiago de Compostela", "Pontevedra", "Ferrol"],
    "PV": ["Bilbao", "Vitoria-Gasteiz", "San Sebastian", "Barakaldo", "Getxo", "Irun", "Portugalete"],
    "CL": ["Valladolid", "Burgos", "Salamanca", "Leon", "Palencia", "Zamora", "Segovia", "Avila", "Soria"],
    "AR": ["Zaragoza", "Huesca", "Teruel"],
    "IB": ["Palma", "Ibiza", "Calvi\u00e0", "Manacor", "Santa Eul\u00e0ria des Riu"],
    "CN": ["Las Palmas de Gran Canaria", "Santa Cruz de Tenerife", "San Crist\u00f3bal de La Laguna", "Telde", "Arona"],
  },
  "IT": {
    "LAZ": ["Rome", "Latina", "Guidonia Montecelio", "Fiumicino", "Viterbo", "Tivoli", "Pomezia", "Anzio", "Velletri"],
    "LOM": ["Milan", "Brescia", "Monza", "Bergamo", "Busto Arsizio", "Como", "Sesto San Giovanni", "Varese", "Pavia", "Cremona", "Lecco", "Mantua"],
    "CAM": ["Naples", "Salerno", "Giugliano in Campania", "Torre del Greco", "Pozzuoli", "Caserta", "Castellammare di Stabia", "Afragola", "Benevento"],
    "VEN": ["Venice", "Verona", "Padua", "Vicenza", "Treviso", "Rovigo", "Chioggia", "Bassano del Grappa", "San Don\u00e0 di Piave"],
    "PIE": ["Turin", "Novara", "Alessandria", "Asti", "Moncalieri", "Cuneo", "Collegno", "Rivoli", "Vercelli", "Biella"],
    "EMI": ["Bologna", "Parma", "Modena", "Reggio Emilia", "Ravenna", "Rimini", "Ferrara", "Forl\u00ec", "Piacenza", "Cesena", "Carpi"],
    "TOS": ["Florence", "Prato", "Livorno", "Arezzo", "Pistoia", "Pisa", "Lucca", "Grosseto", "Massa", "Siena"],
    "SIC": ["Palermo", "Catania", "Messina", "Syracuse", "Marsala", "Gela", "Ragusa", "Trapani", "Caltanissetta", "Agrigento"],
    "PUG": ["Bari", "Taranto", "Foggia", "Andria", "Lecce", "Barletta", "Brindisi", "Altamura", "Molfetta"],
    "LIG": ["Genoa", "La Spezia", "Savona", "Sanremo", "Imperia", "Rapallo", "Chiavari"],
  },
  "NL": {
    "NH": ["Amsterdam", "Haarlem", "Zaanstad", "Haarlemmermeer", "Alkmaar", "Hilversum", "Amstelveen", "Purmerend", "Hoorn"],
    "ZH": ["Rotterdam", "The Hague", "Leiden", "Dordrecht", "Zoetermeer", "Delft", "Alphen aan den Rijn", "Gouda", "Westland"],
    "UT": ["Utrecht", "Amersfoort", "Veenendaal", "Zeist", "Nieuwegein", "Woerden", "Houten", "Soest"],
    "NB": ["Eindhoven", "Tilburg", "Breda", "'s-Hertogenbosch", "Helmond", "Roosendaal", "Oss", "Bergen op Zoom", "Oosterhout"],
    "GE": ["Nijmegen", "Arnhem", "Apeldoorn", "Ede", "Barneveld", "Doetinchem", "Zutphen", "Harderwijk"],
    "OV": ["Enschede", "Zwolle", "Deventer", "Hengelo", "Almelo", "Kampen"],
    "LI": ["Maastricht", "Venlo", "Sittard-Geleen", "Roermond", "Heerlen", "Weert", "Kerkrade"],
    "GR": ["Groningen", "Stadskanaal", "Midden-Groningen", "Oldambt", "Veendam"],
    "FR": ["Leeuwarden", "S\u00fadwest-Frysl\u00e2n", "Smallingerland", "Heerenveen"],
    "DR": ["Emmen", "Assen", "Hoogeveen", "Meppel"],
    "ZE": ["Middelburg", "Vlissingen", "Goes", "Terneuzen"],
    "FL": ["Almere", "Lelystad", "Dronten", "Noordoostpolder", "Zeewolde"],
  },
  "CH": {
    "ZH": ["Zurich", "Winterthur", "Uster", "D\u00fcbendorf", "Dietikon", "Wetzikon", "W\u00e4denswil"],
    "GE": ["Geneva", "Vernier", "Lancy", "Meyrin", "Carouge", "Onex", "Th\u00f4nex"],
    "BE": ["Bern", "Biel/Bienne", "Thun", "K\u00f6niz", "Steffisburg", "Burgdorf", "Ostermundigen"],
    "BS": ["Basel", "Riehen", "Bettingen"],
    "VD": ["Lausanne", "Yverdon-les-Bains", "Montreux", "Renens", "Nyon", "Vevey", "Pulley"],
    "TI": ["Lugano", "Bellinzona", "Locarno", "Mendrisio", "Chiasso"],
    "LU": ["Lucerne", "Emmen", "Kriens", "Horw", "Ebikon"],
    "SG": ["St. Gallen", "Rapperswil-Jona", "Wil", "Gossau", "Uzwil"],
  },
  "IE": {
    "D": ["Dublin", "Swords", "Tallaght", "Blanchardstown", "D\u00fan Laoghaire", "Lucan", "Clondalkin", "Malahide", "Castleknock"],
    "C": ["Cork", "Ballincollig", "Carrigaline", "Cobh", "Midleton", "Mallow", "Youghal", "Bandon"],
    "G": ["Galway", "Tuam", "Ballinasloe", "Loughrea", "Oranmore", "Athenry"],
    "L": ["Limerick", "Castletroy", "Newcastle West", "Annacotty", "Dooradoyle"],
    "W": ["Waterford", "Tramore", "Dungarvan", "Dunmore East"],
    "LH": ["Drogheda", "Dundalk", "Ardee"],
    "MH": ["Navan", "Ashbourne", "Dunboyne", "Ratoath", "Trim", "Kells"],
    "WW": ["Bray", "Greystones", "Arklow", "Wicklow"],
  },
  "NZ": {
    "AKL": ["Auckland", "Manukau", "North Shore", "Waitakere", "Pukekohe", "Hibiscus Coast"],
    "WGN": ["Wellington", "Lower Hutt", "Porirua", "Upper Hutt", "Kapiti", "Masterton"],
    "CAN": ["Christchurch", "Timaru", "Ashburton", "Rangiora", "Rolleston"],
    "WKO": ["Hamilton", "Cambridge", "Te Awamutu", "Taupo", "Tokoroa", "Huntly"],
    "BOP": ["Tauranga", "Rotorua", "Whakatane", "Mount Maunganui", "Te Puke"],
    "OTA": ["Dunedin", "Queenstown", "Wanaka", "Oamaru", "Cromwell"],
    "MWT": ["Palmerston North", "Whanganui", "Levin", "Feilding"],
    "HB": ["Napier", "Hastings", "Havelock North"],
    "TAS": ["Nelson", "Richmond", "Motueka"],
    "SOUT": ["Invercargill", "Gore", "Te Anau"],
  },
  "ZA": {
    "GP": ["Johannesburg", "Pretoria", "Soweto", "Sandton", "Centurion", "Midrand", "Randburg", "Roodepoort", "Kempton Park", "Benoni", "Boksburg"],
    "WC": ["Cape Town", "Stellenbosch", "Paarl", "George", "Somerset West", "Bellville", "Mossel Bay", "Worcester", "Oudtshoorn"],
    "KZN": ["Durban", "Pietermaritzburg", "Pinetown", "Umlazi", "Richards Bay", "Newcastle", "Umhlanga", "Port Shepstone"],
    "EC": ["Gqeberha (Port Elizabeth)", "East London", "Uitenhage", "Mthatha", "Makhanda (Grahamstown)", "Queenstown"],
    "FS": ["Bloemfontein", "Welkom", "Sasolburg", "Bethlehem", "Kroonstad", "Phuthaditjhaba"],
    "MP": ["Mbombela (Nelspruit)", "Witbank (eMalahleni)", "Middelburg", "Secunda", "Standerton"],
    "LP": ["Polokwane", "Tzaneen", "Mokopane", "Thohoyandou", "Phalaborwa", "Bela-Bela"],
    "NW": ["Rustenburg", "Klerksdorp", "Potchefstroom", "Mahikeng", "Brits"],
    "NC": ["Kimberley", "Upington", "Springbok", "Kuruman", "De Aar"],
  },
  "SA": {
    "RI": ["Riyadh", "Al Kharj", "Ad Diriyah", "Al Majma'ah", "Dawadmi", "Al Zulfi"],
    "MK": ["Mecca", "Jeddah", "Taif", "Rabigh", "Al Qunfudhah", "Al Lith"],
    "EP": ["Dammam", "Khobar", "Dhahran", "Al Jubail", "Al Ahsa", "Qatif", "Hafar Al Batin", "Al Khafji"],
    "MD": ["Medina", "Yanbu", "AlUla", "Badr", "Mahd adh Dhahab"],
    "AS": ["Abha", "Khamis Mushait", "Bisha", "Mahayil", "Ahad Rafidah"],
    "TB": ["Tabuk", "Duba", "Haql", "Tayma", "Umluj"],
    "QS": ["Buraidah", "Unaizah", "Ar Rass", "Al Mithnab", "Al Bukayriyah"],
    "HA": ["Hail", "Baqaa", "Al Ghazalah"],
    "JA": ["Jazan", "Sabya", "Abu Arish", "Samtah", "Baish"],
    "NJ": ["Najran", "Sharurah", "Habuna"],
  },
  "PK": {
    "PB": ["Lahore", "Faisalabad", "Rawalpindi", "Gujranwala", "Multan", "Sialkot", "Bahawalpur", "Sargodha", "Sheikhupura", "Jhang"],
    "SD": ["Karachi", "Hyderabad", "Sukkur", "Larkana", "Nawabshah", "Mirpur Khas", "Jacobabad", "Shikarpur"],
    "KP": ["Peshawar", "Mardan", "Abbottabad", "Swat (Mingora)", "Kohat", "Dera Ismail Khan", "Nowshera"],
    "BA": ["Quetta", "Gwadar", "Turbat", "Khuzdar", "Chaman", "Sibi", "Hub"],
    "IS": ["Islamabad"],
  },
  "BD": {
    "DH": ["Dhaka", "Gazipur", "Narayanganj", "Tangail", "Narsingdi", "Faridpur", "Manikganj"],
    "CH": ["Chattogram", "Cox's Bazar", "Cumilla", "Feni", "Brahmanbaria", "Noakhali", "Chandpur"],
    "RJ": ["Rajshahi", "Bogura", "Pabna", "Sirajganj", "Naogaon", "Natore", "Chapai Nawabganj"],
    "KH": ["Khulna", "Jashore", "Kushtia", "Satkhira", "Jhenaidah", "Chuadanga"],
    "SY": ["Sylhet", "Moulvibazar", "Habiganj", "Sunamganj"],
    "BR": ["Barishal", "Patuakhali", "Bhola", "Pirojpur", "Jhalokati", "Barguna"],
    "RP": ["Rangpur", "Dinajpur", "Gaibandha", "Kurigram", "Nilphamari", "Lalmonirhat"],
    "MY": ["Mymensingh", "Jamalpur", "Netrokona", "Sherpur"],
  },
  "NG": {
    "LA": ["Lagos", "Ikeja", "Lekki", "Ikorodu", "Epe", "Badagry", "Surulere", "Yaba", "Victoria Island"],
    "FC": ["Abuja", "Garki", "Wuse", "Maitama", "Asokoro", "Gwarinpa", "Kubuwa"],
    "KN": ["Kano", "Fagge", "Dala", "Gwale", "Nassarawa", "Tarauni"],
    "RV": ["Port Harcourt", "Obio-Akpor", "Eleme", "Okrika", "Oyigbo"],
    "OY": ["Ibadan", "Ogbomosho", "Oyo", "Iseyin", "Saki"],
    "KD": ["Kaduna", "Zaria", "Kafanchan"],
    "ED": ["Benin City", "Uromi", "Auchi", "Ekpoma"],
    "EN": ["Enugu", "Nsukka", "Agbani", "Awgu"],
    "OG": ["Abeokuta", "Sagamu", "Ijebu Ode", "Ota", "Ilaro"],
    "AN": ["Awka", "Onitsha", "Nnewi", "Ekwulobia"],
  },
  "KE": {
    "NRB": ["Nairobi", "Westlands", "Kilimani", "Karen", "Kasarani", "Embakasi", "Lang'ata"],
    "MSA": ["Mombasa", "Nyali", "Likoni", "Changamwe", "Kisauni", "Jomvu"],
    "KSM": ["Kisumu", "Muhoroni", "Nyando", "Seme"],
    "NKU": ["Nakuru", "Naivasha", "Gilgil", "Molo", "Rongai"],
    "ELD": ["Eldoret", "Turbo", "Soy", "Moiben"],
    "KLI": ["Kilifi", "Malindi", "Watamu", "Mtwapa", "Mariakani"],
  },
  "PH": {
    "NCR": ["Manila", "Quezon City", "Makati", "Taguig", "Pasig", "Mandaluyong", "Para\u00f1aque", "Pasay", "Caloocan", "Las Pi\u00f1as", "Muntinlupa", "Marikina"],
    "CEB": ["Cebu City", "Mandaue", "Lapu-Lapu", "Talisay", "Toledo", "Danao", "Carcar"],
    "DAV": ["Davao City", "Digos", "Santa Cruz", "Bansalan"],
    "ILO": ["Iloilo City", "Passi", "Oton", "Pavia", "Santa Barbara"],
    "PAM": ["San Fernando", "Angeles City", "Mabalacat", "Guagua", "Lubao"],
    "CAV": ["Bacoor", "Imus", "Dasmari\u00f1as", "Tagaytay", "General Trias", "Silang"],
    "LAG": ["Calamba", "Santa Rosa", "Bi\u00f1an", "San Pedro", "Cabuyao", "San Pablo"],
    "RIZ": ["Antipolo", "Cainta", "Taytay", "San Mateo", "Angono", "Binangonan"],
  },
  "ID": {
    "JK": ["Central Jakarta", "South Jakarta", "West Jakarta", "East Jakarta", "North Jakarta"],
    "JB": ["Bandung", "Bekasi", "Depok", "Bogor", "Cimahi", "Tasikmalaya", "Cirebon", "Sukabumi", "Karawang"],
    "JT": ["Semarang", "Surakarta (Solo)", "Magelang", "Salatiga", "Pekalongan", "Tegal", "Purwokerto", "Kudus"],
    "JI": ["Surabaya", "Malang", "Sidoarjo", "Gresik", "Kediri", "Jember", "Banyuwangi", "Madiun", "Probolinggo"],
    "BA": ["Denpasar", "Kuta", "Ubud", "Sanur", "Nusa Dua", "Seminyak", "Singaraja", "Tabanan"],
    "SU": ["Medan", "Binjai", "Pematangsiantar", "Tebing Tinggi", "Tanjungbalai", "Padang Sidempuan"],
    "SN": ["Palembang", "Prabumulih", "Lubuklinggau", "Baturaja", "Lahat"],
  },
  "MY": {
    "KUL": ["Kuala Lumpur", "Bukit Bintang", "Bangsar", "Cheras", "Kepong", "Setapak", "Mont Kiara"],
    "SGR": ["Petaling Jaya", "Shah Alam", "Subang Jaya", "Klang", "Puchong", "Cyberjaya", "Kajang", "Ampang", "Rawang"],
    "PNG": ["George Town", "Bayan Lepas", "Butterworth", "Bukit Mertajam", "Seberang Perai", "Batu Kawan"],
    "JHR": ["Johor Bahru", "Iskandar Puteri", "Pasir Gudang", "Batu Pahat", "Muar", "Kluang", "Kulai", "Segamat"],
    "SBH": ["Kota Kinabalu", "Sandakan", "Tawau", "Lahad Datu", "Keningau"],
    "SWK": ["Kuching", "Miri", "Sibu", "Bintulu", "Samarahan"],
    "PRK": ["Ipoh", "Taiping", "Teluk Intan", "Batu Gajah", "Manjung"],
    "MLK": ["Melaka City", "Alor Gajah", "Jasin", "Ayer Keroh"],
    "PJY": ["Putrajaya"],
  },
  "TH": {
    "BKK": ["Bangkok", "Sukhumvit", "Silom", "Chatuchak", "Bang Na", "Thon Buri", "Dusit", "Phaya Thai"],
    "CNX": ["Chiang Mai", "Hang Dong", "San Sai", "Mae Rim", "Saraphi"],
    "HKT": ["Phuket", "Patong", "Kathu", "Thalang", "Chalong", "Rawai"],
    "CBI": ["Chonburi", "Pattaya", "Si Racha", "Bang Lamung", "Sattahip", "Phan Thong"],
    "NMA": ["Nakhon Ratchasima", "Pak Chong", "Phimai", "Sikhiu"],
    "NBI": ["Nonthaburi", "Pak Kret", "Bang Kruai", "Bang Yai", "Bang Bua Thong"],
    "SPK": ["Samut Prakan", "Bang Phli", "Phra Pradaeng", "Bang Bo"],
    "SNI": ["Surat Thani", "Ko Samui", "Ko Pha-ngan", "Phunphin"],
  },
  "VN": {
    "HN": ["Hanoi", "Ba Dinh", "Hoan Kiem", "Dong Da", "Cau Giay", "Hai Ba Trung", "Tay Ho", "Thanh Xuan", "Long Bien", "Nam Tu Liem"],
    "SG": ["Ho Chi Minh City", "District 1", "District 2", "District 7", "Binh Thanh", "Thu Duc", "Tan Binh", "Go Vap", "Phu Nhuan"],
    "DN": ["Da Nang", "Hai Chau", "Son Tra", "Ngu Hanh Son", "Thanh Khe", "Cam Le", "Lien Chieu"],
    "HP": ["Hai Phong", "Hong Bang", "Ngo Quyen", "Le Chan", "Hai An", "Thuy Nguyen"],
    "CT": ["Can Tho", "Ninh Kieu", "Binh Thuy", "Cai Rang", "O Mon"],
    "BD": ["Thu Dau Mot", "Di An", "Thuan An", "Ben Cat", "Tan Uyen"],
    "DNA": ["Bien Hoa", "Long Khanh", "Nhon Trach", "Long Thanh", "Trang Bom"],
    "KH": ["Nha Trang", "Cam Ranh", "Ninh Hoa", "Van Ninh"],
  },
}

/**
 * Get all countries.
 */
export function getCountries(): readonly Country[] {
  return COUNTRIES
}

/**
 * Get country select options. Optional flag parameter prefixes label with emoji flag.
 */
export function getCountryOptions(includeFlag = false): SelectOption[] {
  if (!includeFlag) {
    return [...COUNTRY_OPTIONS]
  }
  return COUNTRIES.map((c) => ({
    label: c.flag ? `${c.flag} ${c.name}` : c.name,
    value: c.code,
  })).sort((a, b) => a.label.localeCompare(b.label))
}

/**
 * Find a country by its ISO code (case-insensitive).
 */
export function getCountryByCode(code: string): Country | undefined {
  if (!code) return undefined
  const upper = code.trim().toUpperCase()
  return COUNTRIES.find((c) => c.code === upper)
}

/**
 * Check if a country code is valid.
 */
export function isValidCountry(code: string): boolean {
  return Boolean(getCountryByCode(code))
}

/**
 * Get all states/provinces for a given country code.
 * Returns an empty array if none are found.
 */
export function getStates(countryCode: string): readonly State[] {
  if (!countryCode) return []
  const upper = countryCode.trim().toUpperCase()
  return STATES_BY_COUNTRY[upper] ?? []
}

/**
 * Get state options for a select field based on country code.
 * Returns [{ label: 'California', value: 'CA' }, ...]
 */
export function getStateOptions(countryCode: string): SelectOption[] {
  return getStates(countryCode).map((s) => ({
    label: s.name,
    value: s.code,
  }))
}

/**
 * Find a state by country code and state code (case-insensitive).
 */
export function getStateByCode(countryCode: string, stateCode: string): State | undefined {
  if (!countryCode || !stateCode) return undefined
  const upperState = stateCode.trim().toUpperCase()
  return getStates(countryCode).find((s) => s.code.toUpperCase() === upperState)
}

/**
 * Check if a state code is valid for the given country.
 */
export function isValidState(countryCode: string, stateCode: string): boolean {
  return Boolean(getStateByCode(countryCode, stateCode))
}

/**
 * Get all cities for a country and state code.
 * Returns an empty array if none are found.
 */
export function getCities(countryCode: string, stateCode: string): readonly string[] {
  if (!countryCode || !stateCode) return []
  const upperCountry = countryCode.trim().toUpperCase()
  const upperState = stateCode.trim().toUpperCase()
  return CITIES_BY_STATE[upperCountry]?.[upperState] ?? []
}

/**
 * Get city options for a select field based on country and state code.
 * Returns [{ label: 'San Francisco', value: 'San Francisco' }, ...]
 */
export function getCityOptions(countryCode: string, stateCode: string): SelectOption[] {
  return getCities(countryCode, stateCode).map((city) => ({
    label: city,
    value: city,
  }))
}

/**
 * Check if a city is mapped for the given country and state.
 */
export function isValidCity(countryCode: string, stateCode: string, cityName: string): boolean {
  if (!cityName) return false
  const normalized = cityName.trim().toLowerCase()
  return getCities(countryCode, stateCode).some((c) => c.toLowerCase() === normalized)
}

/**
 * Format a location selection into a clean, human-readable display string.
 * Example: 'San Francisco, California, United States'
 */
export function formatLocation(location: LocationSelection): string {
  const parts: string[] = []
  if (location.city) {
    parts.push(location.city)
  }
  if (location.stateCode && location.countryCode) {
    const state = getStateByCode(location.countryCode, location.stateCode)
    parts.push(state ? state.name : location.stateCode)
  } else if (location.stateCode) {
    parts.push(location.stateCode)
  }
  if (location.countryCode) {
    const country = getCountryByCode(location.countryCode)
    parts.push(country ? country.name : location.countryCode)
  }
  return parts.join(', ')
}
