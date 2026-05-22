// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract DSMSRegistry {
    address public universityAdmin;
    uint256 public totalCredentials;

    struct Credential {
        uint256 timestamp;
        string studentId;
        address issuer;
        bool isValid;
    }

    mapping(bytes32 => Credential) public credentials;

    event CredentialIssued(bytes32 indexed documentHash, string studentId, address indexed issuer, uint256 timestamp);
    event BatchCredentialIssued(uint256 count, address indexed issuer, uint256 timestamp);

    modifier onlyAdmin() {
        require(msg.sender == universityAdmin, "Unauthorized: Only University Admin");
        _;
    }

    constructor() {
        universityAdmin = msg.sender;
    }

    function issueCredential(bytes32 _documentHash, string memory _studentId) public onlyAdmin {
        require(!credentials[_documentHash].isValid, "Credential already exists");
        credentials[_documentHash] = Credential({
            timestamp: block.timestamp,
            studentId: _studentId,
            issuer: msg.sender,
            isValid: true
        });
        totalCredentials++;
        emit CredentialIssued(_documentHash, _studentId, msg.sender, block.timestamp);
    }

    function batchIssueCredentials(bytes32[] memory _documentHashes, string[] memory _studentIds) public onlyAdmin {
        require(_documentHashes.length == _studentIds.length, "Array lengths must match");
        uint256 issued = 0;
        for (uint256 i = 0; i < _documentHashes.length; i++) {
            if (!credentials[_documentHashes[i]].isValid) {
                credentials[_documentHashes[i]] = Credential({
                    timestamp: block.timestamp,
                    studentId: _studentIds[i],
                    issuer: msg.sender,
                    isValid: true
                });
                totalCredentials++;
                issued++;
                emit CredentialIssued(_documentHashes[i], _studentIds[i], msg.sender, block.timestamp);
            }
        }
        emit BatchCredentialIssued(issued, msg.sender, block.timestamp);
    }

    function verifyCredential(bytes32 _documentHash)
        public
        view
        returns (bool isValid, uint256 timestamp, string memory studentId, address issuer)
    {
        Credential memory cred = credentials[_documentHash];
        return (cred.isValid, cred.timestamp, cred.studentId, cred.issuer);
    }
}
