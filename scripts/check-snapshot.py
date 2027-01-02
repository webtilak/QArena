"""Compare two QArena pg_dump COPY streams offline. Never execute dump SQL."""
import argparse
import hashlib
import io
import os
from pathlib import Path
import re
import subprocess
import sys
from uuid import UUID

AUTH = {"auth.users": "id", "auth.identities": "user_id", "auth.mfa_factors": "user_id"}
APP = {"public." + name: "user_id" for name in (
    "profiles", "bug_reports", "qa_attempts", "qa_board_members", "qa_daily_attempts",
    "user_achievements")}
HEADER = re.compile(rb'COPY ([a-z_]+\.[a-z_]+) \((.+)\) FROM stdin;')


def require(condition):
    if not condition:
        raise ValueError("Unexpected snapshot format or inconsistent accounts")


def read_copy(lines, required):
    result = {}
    table = None
    for line in lines:
        line = line.rstrip(b"\r\n")
        if table is None:
            if not line.startswith(b"COPY "):
                continue
            header = HEADER.fullmatch(line)
            require(header)
            table = header[1].decode("ascii")
            columns = header[2].decode("ascii").replace('"', '').split(", ")
            if table in required:
                require(table not in result)
                result[table] = []
                index = columns.index(required[table])
        elif line == b"\\.":
            table = None
        elif table in required:
            fields = line.split(b"\t")
            require(len(fields) == len(columns))
            result[table].append(UUID(fields[index].decode("ascii")))
    require(table is None and result.keys() == required.keys())
    return result


def validate(auth, app):
    users = set(auth["auth.users"])
    require(users and len(users) == len(auth["auth.users"]))
    require(users == set(auth["auth.identities"]))
    require(users == set(app["public.profiles"]) and len(users) == len(app["public.profiles"]))
    for ids in [*auth.values(), *app.values()]:
        require(users.issuperset(ids))
    return len(users), len(auth["auth.identities"]), len(auth["auth.mfa_factors"])


def inspect(path, digest, required):
    with path.open("rb") as encrypted:
        checksum = hashlib.sha256()
        for chunk in iter(lambda: encrypted.read(65536), b""):
            checksum.update(chunk)
        require(checksum.hexdigest() == digest)
        encrypted.seek(0)
        env = {k: v for k, v in os.environ.items() if not k.upper().startswith("PG")}
        with subprocess.Popen(["gpg", "--decrypt"], stdin=encrypted,
                              stdout=subprocess.PIPE, env=env) as decrypt:
            with subprocess.Popen(["pg_restore", "--data-only", "--file=-"],
                                  stdin=decrypt.stdout, stdout=subprocess.PIPE, env=env) as restore:
                decrypt.stdout.close()
                try:
                    values = read_copy(restore.stdout, required)
                finally:
                    for _ in iter(lambda: restore.stdout.read(65536), b""):
                        pass
                require(restore.wait() == 0)
            require(decrypt.wait() == 0)
    return values


def test():
    def sample(required):
        return "".join(f"COPY {table} (extra, {col}) FROM stdin;\r\nx\\ty\t{UUID(int=1)}\r\n\\.\r\n"
                       for table, col in required.items()).encode()
    auth = read_copy(io.BytesIO(sample(AUTH)), AUTH)
    app = read_copy(io.BytesIO(sample(APP)), APP)
    require(validate(auth, app) == (1, 1, 1))
    for invalid in (b"", sample(AUTH)[:-4], sample(AUTH)*2):
        try:
            read_copy(io.BytesIO(invalid), AUTH)
        except ValueError:
            continue
        raise RuntimeError("Accepted incomplete or repeated COPY sections")
    app["public.bug_reports"].append(UUID(int=2))
    try:
        validate(auth, app)
    except ValueError:
        print("PASS synthetic COPY parsing, incomplete archives, duplicates and orphan detection")
        return
    raise RuntimeError("Accepted orphaned report")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--self-test", action="store_true")
    for name in ("accounts", "application"):
        parser.add_argument("--"+name, type=Path)
        parser.add_argument("--"+name+"-sha256")
    args = parser.parse_args()
    if args.self_test:
        return test()
    if not all((args.accounts, args.application, args.accounts_sha256, args.application_sha256)):
        parser.error("Supply both encrypted files and independent SHA-256 values")
    auth = inspect(args.accounts, args.accounts_sha256, AUTH)
    app = inspect(args.application, args.application_sha256, APP)
    counts = validate(auth, app)
    print("PASS matching users and profiles, identity coverage and account references")
    print("Users %d | Identities %d | MFA factors %d" % counts)


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, subprocess.SubprocessError):
        sys.exit("STOP - Check tools, archive integrity, COPY format and account consistency.")
