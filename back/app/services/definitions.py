from dataclasses import dataclass, field


@dataclass(frozen=True)
class WidgetParam:
    name: str
    type: str


@dataclass(frozen=True)
class WidgetDefinition:
    name: str
    description: str
    params: list[WidgetParam] = field(default_factory=list)

    def to_dict(self) -> dict:
        return {
            "name": self.name,
            "description": self.description,
            "params": [{"name": p.name, "type": p.type} for p in self.params],
        }


@dataclass(frozen=True)
class ServiceDefinition:
    name: str
    widgets: list[WidgetDefinition] = field(default_factory=list)
    # How a user subscribes (kept out of about.json): "free" is available to
    # everyone, "oauth" needs a linked account, "manual" needs an account identifier.
    access: str = "free"

    def to_dict(self) -> dict:
        return {
            "name": self.name,
            "widgets": [w.to_dict() for w in self.widgets],
        }
