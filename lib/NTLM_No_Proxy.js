/* jshint node:true */

function NTLM_No_Proxy() {}

NTLM_No_Proxy.prototype.close = function() {

};

const NEGOTIATE_UNICODE     = 1;
const NEGOTIATE_OEM         = 1 << 1;
const REQUEST_TARGET        = 1 << 2;
const NEGOTIATE_NTLM_KEY    = 1 << 9;
const TARGET_TYPE_DOMAIN    = 1 << 16;
const NEGOTIATE_NTLM2_KEY   = 1 << 19;
const NEGOTIATE_TARGET_INFO = 1 << 23;

NTLM_No_Proxy.prototype.negotiate = function(ntlm_negotiate, negotiate_callback) {
    const target_name = 'ALPHA';
    const target_domain = 'BETA';
    const target_server = 'GAMMA';
    let challenge_flags = REQUEST_TARGET | TARGET_TYPE_DOMAIN;

    // Follow requested NTLM protocol version
    const request_flags = ntlm_negotiate.readUInt32LE(12);
    const ntlm_version = request_flags & NEGOTIATE_NTLM2_KEY ? 2 : 1;
    const use_unicode = request_flags & NEGOTIATE_UNICODE;
    let header_len;
    let data_len;
    let target_name_buffer_len; 

    const target_info_length = 2 + 2 + target_domain.length * 2
        + 2 + 2 + target_server.length * 2
        + 2 + 2;

    if (use_unicode) {
      challenge_flags |= NEGOTIATE_UNICODE;
      target_name_buffer_len = target_name.length * 2;
    } else {
      challenge_flags |= NEGOTIATE_OEM;
      target_name_buffer_len = target_name.length;
    }

    if (ntlm_version === 2) {
      challenge_flags |= NEGOTIATE_NTLM2_KEY | NEGOTIATE_TARGET_INFO;
      header_len = 40 + 8;
      data_len = target_name_buffer_len + target_info_length;
    } else {
      challenge_flags |= NEGOTIATE_NTLM_KEY;
      header_len = 40;
      data_len = target_name_buffer_len;
    }
	
    let challenge = new Buffer(header_len + data_len);
    let offset = 0;

    const header = 'NTLMSSP\0';
    offset += challenge.write(header, 0, 'ascii');

    // Type 2 message
    offset = challenge.writeUInt32LE(0x00000002, offset);

    // Target name security buffer
    offset = challenge.writeUInt16LE(target_name_buffer_len, offset);
    offset = challenge.writeUInt16LE(target_name_buffer_len, offset);
    offset = challenge.writeUInt32LE(header_len, offset);

    // Flags
    offset = challenge.writeUInt32LE(challenge_flags, offset);

    // Server challenge
    offset = challenge.writeUInt32LE(0x89abcdef, offset);
    offset = challenge.writeUInt32LE(0x01234567, offset);

    // Context
    offset = challenge.writeUInt32LE(0, offset);
    offset = challenge.writeUInt32LE(0, offset);

    if (ntlm_version === 2) {
      // Target info security buffer
      offset = challenge.writeUInt16LE(target_info_length, offset);
      offset = challenge.writeUInt16LE(target_info_length, offset);
      offset = challenge.writeUInt32LE(header_len + target_name_buffer_len, offset);
    }

    // Target name data
    offset += challenge.write(target_name, offset, use_unicode ? 'ucs2' : 'ascii');

    if (ntlm_version === 2) {
      // Target info data
      offset = challenge.writeUInt16LE(0x0001, offset); // Server
      offset = challenge.writeUInt16LE(target_server.length * 2, offset);
      offset += challenge.write(target_server, offset, 'ucs2');
      offset = challenge.writeUInt16LE(0x0002, offset); // Domain
      offset = challenge.writeUInt16LE(target_domain.length * 2, offset);
      offset += challenge.write(target_domain, offset, 'ucs2');
      offset = challenge.writeUInt16LE(0x0000, offset); // Terminator block
      offset = challenge.writeUInt16LE(0, offset);
    }

    negotiate_callback(null, challenge);
};

NTLM_No_Proxy.prototype.authenticate = function(ntlm_authenticate, authenticate_callback) {
    authenticate_callback(null, true);
};

module.exports = NTLM_No_Proxy;
