export const GET_CHECK_METHOD = "get_check";

export const LICENSE_CONSISTENCY_SCHEMA = {
  ctor: { params: [], kwparams: {} },
  methods: {
    create_check: {
      params: [
        ["check_id", "string"],
        ["project_name", "string"],
        ["representation_url", "string"],
        ["representation_fingerprint", "string"],
        ["license_url", "string"],
        ["license_fingerprint", "string"],
      ],
      kwparams: {}, readonly: false, ret: "null", payable: false,
    },
    request_check: {
      params: [["check_id", "string"]], kwparams: {}, readonly: false, ret: "dict", payable: false,
    },
    get_check: {
      params: [["check_id", "string"]], kwparams: {}, readonly: true, ret: "dict",
    },
  },
} as const;
